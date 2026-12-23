import mongoose from "mongoose";

const ballSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true },
    seq: { type: Number, required: true },
    cycle: { type: Number, required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    ball: { type: Number, required: true },

    battingTeam: { type: String, required: true },
    batter: { type: String, required: true },
    bowler: { type: String, required: true },

    runs: { type: Number, default: 0 },
    extras: { type: Number, default: 0 },
    extraType: {
      type: String,
      enum: ["wide", "noball", "bye", "legbye", null],
      default: null,
    },
    isLegal: { type: Boolean, default: true },
    wicket: {
      type: new mongoose.Schema(
        { kind: String, playerOut: String },
        { _id: false },
      ),
      default: null,
    },

    commentary: { type: String, default: null },
  },
  { timestamps: true },
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycle: 1, innings: 1 });

export default mongoose.model("Ball", ballSchema);
