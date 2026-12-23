import mongoose from "mongoose";

export const BUCKETS = ["0-5", "6-10", "11+"];

const predictionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    matchId: { type: String, required: true },
    cycle: { type: Number, required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    bucket: { type: String, enum: BUCKETS, required: true },
    points: { type: Number, default: null }, // null = not scored yet
  },
  { timestamps: true },
);

// one prediction per fan per over, enforced by the database
predictionSchema.index(
  { userId: 1, matchId: 1, cycle: 1, innings: 1, over: 1 },
  { unique: true },
);
// used to score an over
predictionSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1 });

export default mongoose.model("Prediction", predictionSchema);
