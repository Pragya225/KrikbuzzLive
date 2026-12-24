import { useState } from "react";
import { api } from "../api/client.js";

const BUCKETS = ["0-5", "6-10", "11+"];
const OVERS = 20;

// same rule as the server, worked out from the latest ball to avoid extra requests
function nextOver({ cycle, innings, over }) {
  if (over < OVERS) return { cycle, innings, over: over + 1 };
  if (innings === 1) return { cycle, innings: 2, over: 1 };
  return { cycle: cycle + 1, innings: 1, over: 1 };
}

const keyOf = ({ cycle, innings, over }) => `${cycle}-${innings}-${over}`;

export default function PredictionCard({ matchId, latest }) {
  const [picks, setPicks] = useState({}); // over key -> bucket
  const [message, setMessage] = useState({ key: "", text: "" });
  const [sending, setSending] = useState(false);

  if (!latest) return null;

  const open = nextOver(latest);
  const key = keyOf(open);
  const picked = picks[key];
  const playing = picks[keyOf(latest)];

  async function predict(bucket) {
    setSending(true);
    setMessage({ key, text: "" });
    try {
      await api(`/matches/${matchId}/predictions`, {
        method: "POST",
        body: { innings: open.innings, over: open.over, bucket },
      });
      setPicks((current) => ({ ...current, [key]: bucket }));
    } catch (err) {
      setMessage({ key, text: err.message });
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="prediction" aria-labelledby="prediction-title">
      <h2 id="prediction-title">Predict over {open.over}</h2>
      <p>Innings {open.innings}: how many runs will it go for?</p>
      <div className="buckets">
        {BUCKETS.map((bucket) => (
          <button
            key={bucket}
            type="button"
            aria-pressed={picked === bucket}
            disabled={sending || Boolean(picked)}
            onClick={() => predict(bucket)}
          >
            {bucket}
          </button>
        ))}
      </div>
      <p role="status">
        {picked
          ? `Locked in: ${picked}`
          : message.key === key
            ? message.text
            : ""}
      </p>
      {playing && <p>Your pick for this over: {playing}</p>}
    </section>
  );
}
