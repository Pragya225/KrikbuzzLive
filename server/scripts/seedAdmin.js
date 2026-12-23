// Creates an admin user, or promotes an existing one.
// Usage (from the server folder): node scripts/seedAdmin.js
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../src/models/User.js";
import { connectDB } from "../src/config/db.js";

const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8) {
  console.error(
    "Set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 characters) in .env",
  );
  process.exit(1);
}

await connectDB();

const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
await User.updateOne(
  { email: ADMIN_EMAIL.trim().toLowerCase() },
  { $set: { role: "admin", passwordHash }, $setOnInsert: { name: "Admin" } },
  { upsert: true },
);

console.log(`Admin ready: ${ADMIN_EMAIL}`);
await mongoose.disconnect();
