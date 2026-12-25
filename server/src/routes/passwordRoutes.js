import { Router } from "express";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { sendEmail } from "../services/email.js";

const router = Router();
const VALID_MS = 15 * 60 * 1000;
const requests = new Map(); // "ip|email" -> times of recent requests

// only the hash is stored, so a database leak does not give usable links
const hash = (token) => crypto.createHash("sha256").update(token).digest("hex");

async function createAndSendLink(email) {
  const token = crypto.randomBytes(32).toString("hex");
  const user = await User.findOneAndUpdate(
    { email },
    {
      resetTokenHash: hash(token),
      resetExpires: new Date(Date.now() + VALID_MS),
    },
  );
  if (!user) return;

  // the token is after "#", so it never appears in server logs
  const link = `${process.env.CLIENT_URL}/reset-password#token=${token}`;
  await sendEmail({
    to: email,
    subject: "Reset your Krikbuzz Live password",
    text: `Open this link to set a new password (valid for 15 minutes):\n\n${link}\n\nIf you did not ask for this, ignore this email.`,
  });
}

router.post("/forgot-password", (req, res) => {
  const email =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email" });
  }

  const key = `${req.ip}|${email}`;
  const recent = (requests.get(key) ?? []).filter(
    (t) => Date.now() - t < VALID_MS,
  );
  if (recent.length >= 3) {
    return res
      .status(429)
      .json({ error: "Too many requests. Try again later." });
  }
  requests.set(key, [...recent, Date.now()]);

  // not awaited: the response looks and takes the same whether the email exists or not
  createAndSendLink(email).catch((err) =>
    console.error("Reset email failed:", err.message),
  );
  res.json({
    message: "If this email is registered, a reset link has been sent.",
  });
});

router.post("/reset-password", async (req, res) => {
  const { token, password } = req.body ?? {};
  if (
    typeof token !== "string" ||
    typeof password !== "string" ||
    password.length < 6
  ) {
    return res.status(400).json({
      error: "A valid link and a password of 6+ characters are required",
    });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  // one atomic step, so a link works only once
  const user = await User.findOneAndUpdate(
    { resetTokenHash: hash(token), resetExpires: { $gt: new Date() } },
    {
      $set: { passwordHash, passwordChangedAt: new Date() },
      $unset: { resetTokenHash: 1, resetExpires: 1 },
    },
  );
  if (!user)
    return res
      .status(400)
      .json({ error: "This link is invalid or has expired" });

  res.json({ message: "Password updated. You can log in now." });
});

export default router;
