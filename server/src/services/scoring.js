// Scores predictions once an over is finished.
import Ball from "../models/Ball.js";
import Prediction, { BUCKETS } from "../models/Prediction.js";

export function bucketFor(runs) {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

// 10 for the right bucket, 3 for a neighbouring bucket, otherwise 0
export function pointsFor(predicted, actual) {
  const distance = Math.abs(
    BUCKETS.indexOf(predicted) - BUCKETS.indexOf(actual),
  );
  if (distance === 0) return 10;
  if (distance === 1) return 3;
  return 0;
}

export async function scoreOver({ matchId, cycle, innings, over }) {
  const filter = { matchId, cycle, innings, over };
  const balls = await Ball.find(filter).lean();
  if (!balls.length) return;

  const runs = balls.reduce((total, b) => total + b.runs + b.extras, 0);
  const actual = bucketFor(runs);

  // three bulk updates, however many fans predicted
  // "points: null" makes it safe to run this twice for the same over
  for (const bucket of BUCKETS) {
    await Prediction.updateMany(
      { ...filter, bucket, points: null },
      { points: pointsFor(bucket, actual) },
    );
  }
}
