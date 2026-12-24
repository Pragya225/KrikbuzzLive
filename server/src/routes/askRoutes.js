import { Router } from "express";
import Ball from "../models/Ball.js";
import Match from "../models/Match.js";
import { requireAuth } from "../middleware/auth.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { classify, classifyByKeywords, answerFromBalls } from "../ai/ask.js";

const router = Router();
const askLimit = rateLimit({ limit: 5, windowMs: 10000 });

router.post("/:id/ask", requireAuth, askLimit, async (req, res) => {
  const question =
    typeof req.body?.question === "string" ? req.body.question.trim() : "";
  if (!question || question.length > 200) {
    return res
      .status(400)
      .json({ error: "question must be 1 to 200 characters" });
  }

  const match = await Match.findById(req.params.id).lean();
  if (!match) return res.status(404).json({ error: "Match not found" });

  let asked;
  try {
    asked = await classify(question);
  } catch (err) {
    console.error("Ask fallback:", err.message);
    asked = classifyByKeywords(question);
  }

  // only the current game, not earlier loops of the demo
  const balls = await Ball.find({ matchId: match._id, cycle: match.cycle })
    .sort({ seq: 1 })
    .lean();
  res.json({ answer: answerFromBalls(asked, balls) });
});

export default router;
