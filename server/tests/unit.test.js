// Unit tests for the pure logic. No database, server or API key needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildScorecard, formatOvers } from "../src/services/scorecard.js";
import { bucketFor, pointsFor } from "../src/services/scoring.js";
import { generateMatch } from "../src/simulator/script.js";
import { answerFromBalls, classifyByKeywords, REFUSAL } from "../src/ai/ask.js";
import { isGrounded } from "../src/ai/commentary.js";
import { isAbusive } from "../src/ai/moderation.js";

const ball = (extra = {}) => ({
  innings: 1,
  over: 1,
  battingTeam: "Delhi Dynamos",
  batter: "Arjun Rao",
  bowler: "Ritvik Das",
  runs: 0,
  extras: 0,
  extraType: null,
  isLegal: true,
  wicket: null,
  ...extra,
});

test("wides add runs but are not legal balls", () => {
  const card = buildScorecard([
    ball({ runs: 4 }),
    ball({ extras: 1, extraType: "wide", isLegal: false }),
  ]);
  assert.equal(card.runs, 5);
  assert.equal(card.overs, "0.1");
  assert.equal(card.batters[0].balls, 1);
  assert.equal(card.bowlers[0].runs, 5);
});

test("leg byes are not charged to the bowler", () => {
  const card = buildScorecard([ball({ extras: 1, extraType: "legbye" })]);
  assert.equal(card.runs, 1);
  assert.equal(card.bowlers[0].runs, 0);
});

test("overs are written as overs.balls", () => {
  assert.equal(formatOvers(0), "0.0");
  assert.equal(formatOvers(17), "2.5");
});

test("prediction buckets and points", () => {
  assert.deepEqual([5, 6, 10, 11].map(bucketFor), [
    "0-5",
    "6-10",
    "6-10",
    "11+",
  ]);
  assert.equal(pointsFor("6-10", "6-10"), 10);
  assert.equal(pointsFor("0-5", "6-10"), 3);
  assert.equal(pointsFor("0-5", "11+"), 0);
});

test("the same seed gives the same match, within cricket limits", () => {
  const match = generateMatch();
  assert.deepEqual(match, generateMatch());
  for (const innings of [1, 2]) {
    const card = buildScorecard(match.filter((b) => b.innings === innings));
    assert.ok(card.legalBalls <= 120 && card.wickets <= 10);
  }
});

test("answers are calculated from balls, and unknown questions are refused", () => {
  const balls = [ball({ runs: 6 }), ball({ runs: 4 })];
  const answer = answerFromBalls({ intent: "top_scorer" }, balls);
  assert.match(answer, /Arjun Rao.*10 runs/);
  assert.equal(answerFromBalls({ intent: "unsupported" }, balls), REFUSAL);
  assert.equal(classifyByKeywords("Who will win?").intent, "unsupported");
});

test("commentary that goes beyond the ball data is rejected", () => {
  const dot = ball();
  assert.equal(isGrounded("Ritvik Das keeps Arjun Rao quiet.", dot), true);
  assert.equal(isGrounded("A huge six!", dot), false);
  assert.equal(isGrounded("Arjun Rao bowls a dot.", dot), false);
  assert.equal(isGrounded("That takes him to 50.", dot), false);
});

test("disguised abuse and threats are blocked", async () => {
  for (const text of ["f u c k you", "fuuuck", "chutia", "go die"]) {
    assert.equal(await isAbusive(text), true, text);
  }
});
