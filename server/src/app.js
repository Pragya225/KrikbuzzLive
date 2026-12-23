import express from "express";
import cors from "cors";
import authRoutes from "./routes/authRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";
import predictionRoutes from "./routes/predictionRoutes.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "10kb" }));

app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});
app.use("/api/matches", predictionRoutes);
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    error: status === 500 ? "Something went wrong" : "Invalid request",
  });
});
export default app;
