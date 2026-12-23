import mongoose from "mongoose";

const chatMessageSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: { type: String, required: true }, // copied, so history needs no join
    text: { type: String, required: true, maxlength: 300 },
  },
  { timestamps: true },
);

// latest messages of a match
chatMessageSchema.index({ matchId: 1, createdAt: -1 });

export default mongoose.model("ChatMessage", chatMessageSchema);
