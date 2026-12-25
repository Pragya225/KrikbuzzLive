import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function requireAuth(req, res, next) {
  const [type, token] = (req.headers.authorization || "").split(" ");
  if (type !== "Bearer" || !token) {
    return res.status(401).json({ error: "Login required" });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }

  // reject tokens issued before the last password change
  const user = await User.findById(req.user.id)
    .select("passwordChangedAt")
    .lean();
  const changed = Math.floor((user?.passwordChangedAt?.getTime() ?? 0) / 1000);
  if (!user || req.user.iat < changed) {
    return res
      .status(401)
      .json({ error: "Session expired. Please log in again." });
  }
  next();
}

export async function requireAdmin(req, res, next) {
  const user = await User.findById(req.user.id).select("role").lean();
  if (user?.role !== "admin")
    return res.status(403).json({ error: "Admin only" });
  next();
}
