// Tests the API contract against a RUNNING server (local or deployed).
// Local:    npm run test:contract
// Deployed: set BASE_URL first
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { WebSocket } from "ws";

const BASE = process.env.BASE_URL || "http://localhost:5000";
const WS_URL = BASE.replace(/^http/, "ws") + "/ws?matchId=demo";

async function call(path, { method = "GET", body, token } = {}) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      ...(body && { "Content-Type": "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  return {
    status: response.status,
    data: await response.json().catch(() => ({})),
  };
}

async function newFan() {
  const email = `t${Date.now()}${Math.floor(Math.random() * 1e6)}@test.com`;
  const body = { name: "Tester", email, password: "secret123" };
  const { status, data } = await call("/api/auth/signup", {
    method: "POST",
    body,
  });
  assert.equal(status, 201);
  return { token: data.token, user: data.user, body };
}

// collects ball messages from one socket for a fixed time
function listen(since, ms) {
  return new Promise((resolve, reject) => {
    const got = [];
    const socket = new WebSocket(`${WS_URL}&since=${since}`);
    socket.on("error", reject);
    socket.on("message", (raw) => {
      const message = JSON.parse(raw);
      if (message.type === "ball")
        got.push({ seq: message.seq, at: Date.now() });
    });
    setTimeout(() => {
      socket.close();
      resolve(got);
    }, ms);
  });
}

async function latestSeq() {
  const { data } = await call("/api/matches/demo");
  return data.lastSeq;
}

let fan;
before(async () => {
  fan = await newFan();
});

test("health", async () => {
  assert.deepEqual((await call("/api/health")).data, { status: "ok" });
});

test("signup makes a fan, login works, wrong password fails", async () => {
  assert.equal(fan.user.role, "fan");
  const { email, password } = fan.body;
  const good = await call("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
  assert.ok(good.data.token);
  const bad = await call("/api/auth/login", {
    method: "POST",
    body: { email, password: "nope123" },
  });
  assert.equal(bad.status, 401);
});

test("only an admin can simulate", async () => {
  const path = "/api/matches/demo/simulate";
  assert.equal((await call(path, { method: "POST" })).status, 401);
  assert.equal(
    (await call(path, { method: "POST", token: fan.token })).status,
    403,
  );
});

test("balls after a seq come in order", async () => {
  const since = (await latestSeq()) - 10;
  const { data } = await call(`/api/matches/demo/balls?since=${since}`);
  assert.ok(data.balls.length >= 10);
  data.balls.forEach((b, i) => assert.equal(b.seq, since + 1 + i));
});

test("one prediction per over", async () => {
  const { data: open } = await call("/api/matches/demo/predictions/next");
  const options = {
    method: "POST",
    token: fan.token,
    body: { innings: open.innings, over: open.over, bucket: "6-10" },
  };
  assert.equal(
    (await call("/api/matches/demo/predictions", options)).status,
    201,
  );
  assert.equal(
    (await call("/api/matches/demo/predictions", options)).status,
    409,
  );
});

test("chat allows 5 messages in 10 seconds", async () => {
  const codes = [];
  for (let i = 1; i <= 6; i++) {
    const options = {
      method: "POST",
      token: fan.token,
      body: { text: `Great shot ${i}` },
    };
    codes.push((await call("/api/matches/demo/chat", options)).status);
  }
  assert.deepEqual(codes, [201, 201, 201, 201, 201, 429]);
});

test("abusive chat is blocked with 422", async () => {
  const other = await newFan();
  const options = {
    method: "POST",
    token: other.token,
    body: { text: "you chutiya" },
  };
  assert.equal((await call("/api/matches/demo/chat", options)).status, 422);
});

test("ask answers from data and refuses predictions", async () => {
  const ask = (question) =>
    call("/api/matches/demo/ask", {
      method: "POST",
      token: fan.token,
      body: { question },
    });
  assert.equal(
    typeof (await ask("Who is the top scorer?")).data.answer,
    "string",
  );
  assert.match((await ask("Who will win?")).data.answer, /can't answer/);
});

test(
  "50 clients get the same balls, in order, within 1 second",
  { timeout: 30000 },
  async () => {
    const since = await latestSeq();
    const clients = await Promise.all(
      Array.from({ length: 50 }, () => listen(since, 9000)),
    );

    const arrivals = new Map(); // seq -> arrival times
    for (const got of clients) {
      assert.ok(got.length >= 2, "a client got too few balls");
      got.forEach((b, i) => {
        assert.equal(b.seq, since + 1 + i, "gap or duplicate");
        if (!arrivals.has(b.seq)) arrivals.set(b.seq, []);
        arrivals.get(b.seq).push(b.at);
      });
    }

    // skip balls sent as replay, and the last one, which may still be on its way
    const live = [...arrivals.values()]
      .slice(1, -1)
      .filter((times) => times.length === 50);
    const worst = Math.max(
      0,
      ...live.map((t) => Math.max(...t) - Math.min(...t)),
    );
    console.log(`worst gap between first and last client: ${worst} ms`);
    assert.ok(worst < 1000);
  },
);
