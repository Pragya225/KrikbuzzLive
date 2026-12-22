import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    _id: { type: String }, // demo match ki id "demo" hogi, isliye String
    title: { type: String, required: true },
    teams: { type: [String], required: true },
    status: {
      type: String,
      enum: ["upcoming", "live", "finished"],
      default: "upcoming",
    },

    cycle: { type: Number, default: 1 }, // demo kitvi baar loop ho raha hai
    innings: { type: Number, default: 1 },
    lockedOver: { type: Number, default: 0 }, // is over tak predictions band
  },
  { timestamps: true },
);

export default mongoose.model("Match", matchSchema);
