import { useEffect, useState } from "react";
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
  const [history, setHistory] = useState([]);
  const overKey = latest ? keyOf(latest) : "";

  // reload my picks when a new over starts, which is also when points arrive
  useEffect(() => {
    if (!overKey) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { predictions } = await api(
          `/matches/${matchId}/predictions/mine`,
        );
        if (cancelled) return;
        setHistory(predictions);
        const saved = Object.fromEntries(
          predictions.map((p) => [keyOf(p), p.bucket]),
        );
        setPicks((current) => ({ ...current, ...saved }));
      } catch {
        // keep what is already on screen; the next over tries again
      }
    }, Math.random() * 1500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [matchId, overKey]);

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
      <ul>
        {history
          .filter((p) => p.points !== null)
          .slice(0, 3)
          .map((p) => (
            <li key={keyOf(p)}>
              Innings {p.innings}, over {p.over}: you picked {p.bucket}, +
              {p.points}
            </li>
          ))}
      </ul>
    </section>
  );
}
