import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 50 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["fan", "admin"], default: "fan" },
    resetTokenHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    passwordChangedAt: { type: Date },
  },
  { timestamps: true },
);

export default mongoose.model("User", userSchema);
