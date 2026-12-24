import { useEffect, useState } from "react";
import { api } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

// refreshKey changes when a new over starts, which is when points change
export default function Leaderboard({ matchId, refreshKey }) {
  const { user } = useAuth();
  const [rows, setRows] = useState(null); // null = not loaded yet
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // random delay, so all fans do not call the server at the same instant
    const timer = setTimeout(async () => {
      try {
        const data = await api(`/matches/${matchId}/leaderboard`);
        if (!cancelled) {
          setRows(data.leaderboard);
          setFailed(false);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    }, Math.random() * 2000);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [matchId, refreshKey, retry]);

  return (
    <section className="leaderboard" aria-labelledby="leaderboard-title">
      <h2 id="leaderboard-title">Leaderboard</h2>

      {failed && (
        <div role="alert">
          <p className="error">Could not load the leaderboard.</p>
          <button type="button" onClick={() => setRetry((n) => n + 1)}>
            Retry
          </button>
        </div>
      )}
      {!failed && rows === null && <p role="status">Loading...</p>}
      {rows?.length === 0 && (
        <p>No points yet. Predict an over to get on the board.</p>
      )}

      {rows?.length > 0 && (
        <table>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Fan</th>
              <th scope="col">Points</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.userId}
                className={row.userId === user.id ? "me" : undefined}
              >
                <td>{row.rank}</td>
                <td>
                  {row.name}
                  {row.userId === user.id && " (you)"}
                </td>
                <td>{row.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
