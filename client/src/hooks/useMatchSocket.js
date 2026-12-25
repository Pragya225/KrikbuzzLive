// Live match data: loads the current game, then follows it over WebSocket.
// After a disconnect it sends the last seq it saw, so no ball is missed.
import { useEffect, useState } from "react";
import { api } from "../api/client.js";

const HISTORY = 300; // more than the balls in one demo game
const SILENCE_MS = 15000; // balls come every few seconds, so silence means a dead link

// keep balls of the newest game only, without duplicates
function addBalls(current, incoming) {
  let next = current;
  for (const ball of incoming) {
    const last = next.at(-1);
    if (last && ball.seq <= last.seq) continue;
    next = last && ball.cycle !== last.cycle ? [ball] : [...next, ball];
  }
  return next;
}

export function useMatchSocket(matchId) {
  const [balls, setBalls] = useState([]);
  const [chat, setChat] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | live | reconnecting | error
  const [attempt, setAttempt] = useState(0); // changes when the user presses Retry

  useEffect(() => {
    let socket;
    let retryTimer;
    let silenceTimer;
    let lastSeq = 0;
    let delay = 1000;
    let stopped = false;

    function receive(incoming) {
      lastSeq = Math.max(lastSeq, ...incoming.map((b) => b.seq));
      setBalls((current) => addBalls(current, incoming));
    }

    function drop() {
      clearTimeout(silenceTimer);
      clearTimeout(retryTimer);
      if (!socket) return;
      socket.onopen = socket.onmessage = socket.onclose = null;
      socket.close();
      socket = null;
    }

    function reconnect() {
      drop();
      if (stopped) return;
      setStatus("reconnecting");
      retryTimer = setTimeout(connect, delay);
      delay = Math.min(delay * 2, 10000);
    }

    function watch() {
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(reconnect, SILENCE_MS);
    }

    function connect() {
      drop();
      const protocol = location.protocol === "https:" ? "wss" : "ws";
      const id = encodeURIComponent(matchId);
      socket = new WebSocket(
        `${protocol}://${location.host}/ws?matchId=${id}&since=${lastSeq}`,
      );
      watch();

      socket.onopen = () => {
        delay = 1000;
        setStatus("live");
      };
      socket.onmessage = (event) => {
        watch();
        const message = JSON.parse(event.data);
        if (message.type === "ball") {
          receive([message]);
        } else if (message.type === "commentary") {
          setBalls((current) =>
            current.map((b) =>
              b.seq === message.seq
                ? { ...b, commentary: message.commentary }
                : b,
            ),
          );
        } else if (message.type === "chat") {
          setChat((current) => [...current, message].slice(-100));
        }
      };
      socket.onclose = reconnect;
    }

    async function start() {
      try {
        const { lastSeq: latest } = await api(`/matches/${matchId}`);
        const data = await api(
          `/matches/${matchId}/balls?since=${Math.max(0, latest - HISTORY)}`,
        );
        const history = await api(`/matches/${matchId}/chat`);
        if (stopped) return;
        receive(data.balls);
        setChat(history.messages);
        connect();
      } catch {
        if (!stopped) setStatus("error");
      }
    }

    // phones often lose network without the socket noticing
    const goOffline = () => socket && reconnect();
    const goOnline = () => {
      if (!socket && lastSeq) {
        delay = 1000;
        connect();
      }
    };
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);

    start();

    return () => {
      stopped = true;
      drop();
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, [matchId, attempt]);

  function retry() {
    setStatus("loading");
    setBalls([]);
    setChat([]);
    setAttempt((n) => n + 1);
  }

  return { balls, chat, status, retry };
}
