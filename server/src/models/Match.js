import mongoose from "mongoose";

const matchSchema = new mongoose.Schema(
  {
    _id: { type: String }, // the demo match uses the id "demo", so this is a String
    title: { type: String, required: true },
    teams: { type: [String], required: true },
    status: {
      type: String,
      enum: ["upcoming", "live", "finished"],
      default: "upcoming",
    },

    cycle: { type: Number, default: 1 }, // how many times the demo has looped
    innings: { type: Number, default: 1 },
    lockedOver: { type: Number, default: 0 }, // is over tak predictions band
  },
  { timestamps: true },
);

export default mongoose.model("Match", matchSchema);
