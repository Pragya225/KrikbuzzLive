import { Router } from "express";
import Match from "../models/Match.js";
import Ball from "../models/Ball.js";
import { buildScorecard } from "../services/scorecard.js";
import { tick } from "../simulator/engine.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();

router.get("/", async (req, res) => {
  const matches = await Match.find().select("-__v").lean();
  res.json({ matches });
});

// match details with the scorecard of the current game
router.get("/:id", async (req, res) => {
  const match = await Match.findById(req.params.id).select("-__v").lean();
  if (!match) return res.status(404).json({ error: "Match not found" });

  const balls = await Ball.find({ matchId: match._id, cycle: match.cycle })
    .sort({ seq: 1 })
    .lean();

  const innings = [1, 2]
    .map((number) => {
      const list = balls.filter((b) => b.innings === number);
      if (!list.length) return null;
      return {
        innings: number,
        battingTeam: list[0].battingTeam,
        ...buildScorecard(list),
      };
    })
    .filter(Boolean);

  res.json({ match, innings, lastSeq: balls.at(-1)?.seq ?? 0 });
});

// every ball after the given seq, in order
router.get("/:id/balls", async (req, res) => {
  const since = Number(req.query.since ?? 0);
  if (!Number.isInteger(since) || since < 0) {
    return res
      .status(400)
      .json({ error: "since must be a non-negative integer" });
  }
  if (!(await Match.exists({ _id: req.params.id }))) {
    return res.status(404).json({ error: "Match not found" });
  }

  const balls = await Ball.find({ matchId: req.params.id, seq: { $gt: since } })
    .sort({ seq: 1 })
    .select("-_id -__v -createdAt -updatedAt")
    .lean();
  res.json({ balls });
});

// admin only: bowl the next ball immediately
router.post("/:id/simulate", requireAuth, requireAdmin, async (req, res) => {
  if (req.params.id !== "demo") {
    return res
      .status(404)
      .json({ error: "Only the demo match can be simulated" });
  }
  const { _id, __v, createdAt, updatedAt, ...ball } = await tick();
  res.status(201).json({ ball });
});

export default router;
