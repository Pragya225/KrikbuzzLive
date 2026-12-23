import { Router } from "express";
import ChatMessage from "../models/ChatMessage.js";
import Match from "../models/Match.js";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { broadcast } from "../realtime/hub.js";
import { isAbusive } from "../ai/moderation.js";

const router = Router();
const chatLimit = rateLimit({ limit: 5, windowMs: 10000 });

function toPublic(message) {
  const { _id, matchId, userId, name, text, createdAt } = message;
  return { id: _id, matchId, userId, name, text, createdAt };
}

// last 50 messages, oldest first
router.get("/:id/chat", async (req, res) => {
  const messages = await ChatMessage.find({ matchId: req.params.id })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  res.json({ messages: messages.reverse().map(toPublic) });
});

router.post("/:id/chat", requireAuth, chatLimit, async (req, res) => {
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text || text.length > 300) {
    return res.status(400).json({ error: "text must be 1 to 300 characters" });
  }

  if (!(await Match.exists({ _id: req.params.id }))) {
    return res.status(404).json({ error: "Match not found" });
  }
  const user = await User.findById(req.user.id).lean();
  if (!user) return res.status(401).json({ error: "User no longer exists" });
  if (await isAbusive(text)) {
    return res.status(422).json({ error: "Message blocked by moderation" });
  }
  const saved = await ChatMessage.create({
    matchId: req.params.id,
    userId: user._id,
    name: user.name,
    text,
  });
  const message = toPublic(saved.toObject());

  broadcast(req.params.id, { type: "chat", ...message });
  res.status(201).json({ message });
});

export default router;
