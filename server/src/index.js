import "dotenv/config";
import http from "http";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import { initHub, publishBall } from "./realtime/hub.js";
import { startSimulator } from "./simulator/engine.js";
import { addCommentary } from "./ai/commentary.js";

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);

await connectDB();
initHub(server);
await startSimulator({
  onBall: (ball) => {
    publishBall(ball);
    addCommentary(ball);
  },
});
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
