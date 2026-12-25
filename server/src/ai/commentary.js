// One line of commentary per ball, added AFTER the ball is already live.
// The demo match repeats, so lines are generated in batches and saved,
// which means a server restart does not spend the LLM quota again.
import mongoose from "mongoose";
import Ball from "../models/Ball.js";
import { broadcast } from "../realtime/hub.js";
import { generateMatch, TEAMS } from "../simulator/script.js";
import { askLLM } from "./llm.js";

const BATCH_SIZE = 10;
const RETRY_AFTER_MS = 60000;
const PAUSE_AFTER_429_MS = 5 * 60000;

// _id is the position of the ball in the match script
const Line = mongoose.model(
  "CommentaryLine",
  new mongoose.Schema({ _id: Number, text: String }),
);
let pausedUntil = 0; // set when the LLM says we are over the limit

const script = generateMatch();
const players = TEAMS.flatMap((team) => team.players);
const cache = new Map(); // position in script -> AI line
const batches = new Map(); // batch number -> promise

const SYSTEM_PROMPT = `You are a cricket commentator.
You get a JSON array of balls. Reply with ONLY a JSON array of objects {"i": number, "line": string},
one for each ball with the same i, each line lively and at most 20 words.
The bowler delivers the ball and the batter faces it; never swap them.
Use only the facts given for that ball. Never mention the score, totals, milestones,
earlier balls, field positions of other players, or any other player's name.`;

// only the facts the model is allowed to use
function facts(ball) {
  return {
    batter: ball.batter,
    bowler: ball.bowler,
    runsOffBat: ball.runs,
    extraType: ball.extraType,
    extraRuns: ball.extras,
    wicket: ball.wicket?.kind ?? null,
  };
}

// true if the line says this player did one of these actions
function says(line, name, actions) {
  const parts = name.split(" ").join("|");
  return new RegExp(`\\b(${parts})\\s+(${actions})\\b`, "i").test(line);
}

// rejects lines that state something the ball data does not support
export function isGrounded(line, ball) {
  if (typeof line !== "string" || !line.trim() || line.length > 200)
    return false;

  const numbers = line.match(/\d+/g) ?? [];
  if (numbers.some((n) => Number(n) !== ball.runs && Number(n) !== ball.extras))
    return false;

  const otherPlayer = players.some(
    (name) =>
      name !== ball.batter &&
      name !== ball.bowler &&
      name
        .split(" ")
        .some((part) => new RegExp(`\\b${part}\\b`, "i").test(line)),
  );
  if (otherPlayer) return false;

  // roles must not be swapped
  if (says(line, ball.batter, "bowls|delivers|sends")) return false;
  if (says(line, ball.bowler, "hits|smashes|scores|is out")) return false;

  if (/\b(fifty|century|hat-?trick)\b/i.test(line)) return false;
  if (!ball.wicket && /\b(wicket|caught|lbw|dismissed)\b/i.test(line))
    return false;
  if (ball.runs !== 6 && /\bsix\b/i.test(line)) return false;
  if (ball.runs !== 4 && /\bfour\b/i.test(line)) return false;
  // the ball data has no shot direction, fielding position or crowd
  if (
    /\b(leg side|off side|cover|mid-?wicket|square|fine leg|third man|long[- ](on|off)|crowd)\b/i.test(
      line,
    )
  ) {
    return false;
  }
  if (![4, 6].includes(ball.runs) && /\bboundary\b/i.test(line)) return false;
  if (
    ball.runs !== 6 &&
    /\b(maximum|over the (ropes|fence)|into the (stands|crowd))\b/i.test(line)
  )
    return false;
  if (ball.wicket?.kind !== "bowled" && /\bbowled (him|her)\b/i.test(line))
    return false;
  if (/\b(third|another|in a row|consecutive|maiden)\b/i.test(line))
    return false;
  return true;
}

// used when the LLM is unavailable or its line is rejected
export function fallbackLine(ball) {
  const { bowler, batter } = ball;
  if (ball.wicket)
    return `OUT! ${batter} is ${ball.wicket.kind}, ${bowler} strikes.`;
  if (ball.extraType === "wide") return `Wide from ${bowler}.`;
  if (ball.extraType === "noball") return `No ball from ${bowler}.`;
  if (ball.extraType === "legbye")
    return `${bowler} to ${batter}, leg bye taken.`;
  if (ball.runs === 6) return `SIX! ${batter} launches ${bowler}.`;
  if (ball.runs === 4)
    return `FOUR! ${batter} finds the boundary off ${bowler}.`;
  if (ball.runs === 0) return `${bowler} to ${batter}, no run.`;
  return `${bowler} to ${batter}, ${ball.runs} run${ball.runs > 1 ? "s" : ""}.`;
}

async function generateBatch(number) {
  const start = number * BATCH_SIZE;
  const balls = script.slice(start, start + BATCH_SIZE);

  const saved = await Line.find({
    _id: { $gte: start, $lt: start + balls.length },
  }).lean();
  if (saved.length) {
    for (const { _id, text } of saved) {
      if (isGrounded(text, script[_id])) cache.set(_id, text);
    }
    return;
  }
  if (Date.now() < pausedUntil) throw new Error("LLM paused after rate limit");

  const reply = await askLLM({
    system: SYSTEM_PROMPT,
    user: JSON.stringify(balls.map((ball, i) => ({ i, ...facts(ball) }))),
    maxTokens: 1200,
    timeoutMs: 10000,
  });
  const lines = JSON.parse(
    reply.slice(reply.indexOf("["), reply.lastIndexOf("]") + 1),
  );

  balls.forEach((ball, i) => {
    const line = lines.find((item) => item?.i === i)?.line;
    if (isGrounded(line, ball)) cache.set(start + i, line.trim());
  });

  const writes = balls
    .map((_, i) => start + i)
    .filter((index) => cache.has(index))
    .map((index) => ({
      updateOne: {
        filter: { _id: index },
        update: { text: cache.get(index) },
        upsert: true,
      },
    }));
  if (writes.length) await Line.bulkWrite(writes);
}

function loadBatch(number) {
  if (!batches.has(number)) {
    const promise = generateBatch(number).catch((err) => {
      if (err.message.includes("429"))
        pausedUntil = Date.now() + PAUSE_AFTER_429_MS;
      console.error("Commentary fallback:", err.message);
      setTimeout(() => batches.delete(number), RETRY_AFTER_MS).unref();
    });
    batches.set(number, promise);
  }
  return batches.get(number);
}

// call without await, so the live feed never waits for the LLM
export async function addCommentary(ball) {
  try {
    const index = (ball.seq - 1) % script.length;
    const number = Math.floor(index / BATCH_SIZE);
    const current = loadBatch(number);
    loadBatch((number + 1) % Math.ceil(script.length / BATCH_SIZE)); // prepare the next one

    await current;
    const commentary = cache.get(index) ?? fallbackLine(ball);

    await Ball.updateOne({ _id: ball._id }, { commentary });
    broadcast(ball.matchId, {
      type: "commentary",
      matchId: ball.matchId,
      seq: ball.seq,
      commentary,
    });
  } catch (err) {
    console.error("Commentary failed:", err.message);
  }
}
