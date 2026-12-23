// WebSocket hub: replays missed balls, then streams live messages.
import { WebSocketServer, WebSocket } from "ws";
import Ball from "../models/Ball.js";

const rooms = new Map(); // matchId -> Set of sockets

function toMessage(ball) {
  const { _id, __v, createdAt, updatedAt, ...data } = ball;
  return { type: "ball", ...data };
}

function deliver(ws, message, text = JSON.stringify(message)) {
  if (ws.readyState !== WebSocket.OPEN) return;
  if (message.type === "ball") {
    if (message.seq <= ws.lastSeq) return; // already sent during replay
    ws.lastSeq = message.seq;
  }
  ws.send(text);
}

export function broadcast(matchId, message) {
  const text = JSON.stringify(message); // serialize once for all clients
  for (const ws of rooms.get(matchId) ?? []) {
    if (ws.queue)
      ws.queue.push(message); // still replaying, hold it
    else deliver(ws, message, text);
  }
}

export function publishBall(ball) {
  broadcast(ball.matchId, toMessage(ball));
}

async function onConnection(ws, req) {
  ws.on("error", () => ws.terminate());

  const { searchParams } = new URL(req.url, "http://localhost");
  const matchId = searchParams.get("matchId");
  if (!matchId) return ws.close(1008, "matchId is required");

  const since = searchParams.has("since")
    ? Number(searchParams.get("since"))
    : null;
  if (since !== null && (!Number.isInteger(since) || since < 0)) {
    return ws.close(1008, "since must be a non-negative integer");
  }

  ws.isAlive = true;
  ws.on("pong", () => (ws.isAlive = true));

  ws.lastSeq = since ?? 0;
  ws.queue = []; // join the room BEFORE querying, so no ball slips through
  if (!rooms.has(matchId)) rooms.set(matchId, new Set());
  rooms.get(matchId).add(ws);
  ws.on("close", () => {
    const room = rooms.get(matchId);
    room?.delete(ws);
    if (room?.size === 0) rooms.delete(matchId);
  });

  try {
    if (since !== null) {
      const missed = await Ball.find({ matchId, seq: { $gt: since } })
        .sort({ seq: 1 })
        .lean();
      for (const ball of missed) deliver(ws, toMessage(ball));
    }
    for (const message of ws.queue) deliver(ws, message);
    ws.queue = null; // from now on, send live
  } catch (err) {
    console.error("Replay failed:", err.message);
    ws.close(1011, "Replay failed");
  }
}

export function initHub(server) {
  const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 1024 });
  wss.on("connection", onConnection);

  // drop dead connections (for example, a phone that lost network)
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30000);
  wss.on("close", () => clearInterval(heartbeat));

  return wss;
}
