import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const router = Router();

const failures = new Map(); // "ip|email" -> times of failed logins
const WINDOW = 15 * 60 * 1000;

function sendAuth(res, status, user) {
  const token = jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d",
    },
  );
  res.status(status).json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
}

router.post("/signup", async (req, res) => {
  // role jaan-boojh kar nahi le rahe, warna koi bhi admin ban jayega
  const { email, password, name } = req.body ?? {};

  // type check: {"$ne": null} jaise objects (NoSQL injection) yahin ruk jayenge
  if (
    ![email, password, name].every((v) => typeof v === "string" && v.trim())
  ) {
    return res.status(400).json({ error: "name, email, password required" });
  }
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
    return res.status(400).json({ error: "Enter a valid email" });
  }
  if (password.length < 6) {
    return res
      .status(400)
      .json({ error: "Password should be atleast of 6 characters" });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash });
    sendAuth(res, 201, user);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: "Email already registered" });
    }
    if (err.name === "ValidationError") {
      return res.status(400).json({ error: err.message });
    }
    throw err; // Express 5 ise khud error handler tak bhej deta hai
  }
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ error: "email, password required" });
  }
  const key = `${req.ip}|${email.trim().toLowerCase()}`;
  const recent = (failures.get(key) ?? []).filter(
    (t) => Date.now() - t < WINDOW,
  );
  if (recent.length >= 5) {
    return res
      .status(429)
      .json({ error: "Too many failed attempts. Try again later." });
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
    "+passwordHash",
  );
  const ok = user && (await bcrypt.compare(password, user.passwordHash));

  if (!ok) {
    failures.set(key, [...recent, Date.now()]);
    return res.status(401).json({ error: "Invalid email or password" });
  }
  failures.delete(key);

  sendAuth(res, 200, user);
});

export default router;
