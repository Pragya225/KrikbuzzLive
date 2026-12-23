// Plays the match script forever: one ball per interval.
import Ball from "../models/Ball.js";
import Match from "../models/Match.js";
import { generateMatch, TEAMS } from "./script.js";

const MATCH_ID = "demo";
const KEEP_CYCLES = 20; // older games are deleted so the database stays small
const script = generateMatch();

let seq = 0; // seq of the last saved ball
let onBall = () => {};
let running = Promise.resolve();

async function loadSeq() {
  const last = await Ball.findOne({ matchId: MATCH_ID })
    .sort({ seq: -1 })
    .lean();
  seq = last?.seq ?? 0;
}

async function playNextBall() {
  // position in the match is derived from seq, so a restart resumes correctly
  const ball = script[seq % script.length];
  const cycle = Math.floor(seq / script.length) + 1;

  // lock predictions for this over BEFORE the ball goes out
  await Match.updateOne(
    { _id: MATCH_ID },
    { cycle, innings: ball.innings, lockedOver: ball.over, status: "live" },
  );

  let saved;
  try {
    saved = await Ball.create({
      ...ball,
      matchId: MATCH_ID,
      cycle,
      seq: seq + 1,
    });
  } catch (err) {
    if (err.code === 11000) await loadSeq(); // seq already used, re-sync
    throw err;
  }
  seq += 1;
  onBall(saved.toObject());

  if (seq % script.length === 1 && cycle > KEEP_CYCLES) {
    await Ball.deleteMany({
      matchId: MATCH_ID,
      cycle: { $lte: cycle - KEEP_CYCLES },
    });
  }
  return saved.toObject();
}

// calls are chained so two balls can never be generated at the same time
export function tick() {
  const result = running.then(playNextBall);
  running = result.catch(() => {});
  return result;
}

export async function startSimulator(options) {
  onBall = options.onBall;

  await Match.updateOne(
    { _id: MATCH_ID },
    { $setOnInsert: { title: "Demo T20", teams: TEAMS.map((t) => t.name) } },
    { upsert: true },
  );
  await loadSeq();

  const interval = Number(process.env.BALL_INTERVAL_MS) || 2500;
  const loop = async () => {
    try {
      await tick();
    } catch (err) {
      console.error("Simulator error:", err.message);
    }
    setTimeout(loop, interval);
  };
  loop();
}
