import { Router } from "express";
import Match from "../models/Match.js";
import Prediction, { BUCKETS } from "../models/Prediction.js";
import { requireAuth } from "../middleware/auth.js";

const OVERS = 20;
const router = Router();

// The only over that is open for predictions.
// Assumes both innings last 20 overs, which is true for the demo script.
function nextOver({ cycle, innings, lockedOver }) {
  if (lockedOver < OVERS) return { cycle, innings, over: lockedOver + 1 };
  if (innings === 1) return { cycle, innings: 2, over: 1 };
  return { cycle: cycle + 1, innings: 1, over: 1 };
}

router.get("/:id/predictions/next", async (req, res) => {
  const match = await Match.findById(req.params.id).lean();
  if (!match) return res.status(404).json({ error: "Match not found" });
  res.json(nextOver(match));
});

router.post("/:id/predictions", requireAuth, async (req, res) => {
  const { innings, over, bucket } = req.body ?? {};
  if (
    !Number.isInteger(innings) ||
    !Number.isInteger(over) ||
    !BUCKETS.includes(bucket)
  ) {
    return res
      .status(400)
      .json({ error: "innings, over and bucket (0-5, 6-10, 11+) required" });
  }

  const match = await Match.findById(req.params.id).lean();
  if (!match) return res.status(404).json({ error: "Match not found" });

  const open = nextOver(match);
  if (innings !== open.innings || over !== open.over) {
    return res
      .status(409)
      .json({ error: "Predictions are closed for this over", open });
  }

  let prediction;
  try {
    prediction = await Prediction.create({
      userId: req.user.id,
      matchId: match._id,
      cycle: open.cycle,
      innings,
      over,
      bucket,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ error: "You have already predicted this over" });
    }
    throw err;
  }

  // the over may have started while we were saving, so check the lock again
  const latest = nextOver(await Match.findById(match._id).lean());
  if (
    latest.cycle !== open.cycle ||
    latest.innings !== innings ||
    latest.over !== over
  ) {
    await Prediction.deleteOne({ _id: prediction._id });
    return res
      .status(409)
      .json({ error: "Predictions are closed for this over", open: latest });
  }

  res.status(201).json({
    prediction: { id: prediction.id, cycle: open.cycle, innings, over, bucket },
  });
});

router.get("/:id/predictions/mine", requireAuth, async (req, res) => {
  const predictions = await Prediction.find({
    matchId: req.params.id,
    userId: req.user.id,
  })
    .sort({ createdAt: -1 })
    .limit(10)
    .select("-_id cycle innings over bucket points")
    .lean();
  res.json({ predictions });
});

router.get("/:id/leaderboard", async (req, res) => {
  const leaderboard = await Prediction.aggregate([
    { $match: { matchId: req.params.id, points: { $ne: null } } },
    {
      $group: {
        _id: "$userId",
        points: { $sum: "$points" },
        correct: { $sum: { $cond: [{ $eq: ["$points", 10] }, 1, 0] } },
        played: { $sum: 1 },
      },
    },
    { $sort: { points: -1, correct: -1, _id: 1 } },
    { $limit: 20 },
    {
      $lookup: {
        from: "users",
        localField: "_id",
        foreignField: "_id",
        as: "user",
      },
    },
    { $unwind: "$user" },
  ]);

  res.json({
    leaderboard: leaderboard.map((row, index) => ({
      rank: index + 1,
      userId: row._id,
      name: row.user.name, // never send email or password hash
      points: row.points,
      correct: row.correct,
      played: row.played,
    })),
  });
});

export default router;
