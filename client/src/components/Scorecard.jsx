import { useEffect, useState } from "react";
import { api } from "../api/client.js";

function Table({ title, heads, rows }) {
  return (
    <table>
      <caption>{title}</caption>
      <thead>
        <tr>
          {heads.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, ...cells]) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            {cells.map((cell, i) => (
              <td key={i}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// refreshKey changes on a new over or a wicket
export default function Scorecard({ matchId, refreshKey }) {
  const [innings, setInnings] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await api(`/matches/${matchId}`);
        if (!cancelled) {
          setInnings(data.innings);
          setFailed(false);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    }, Math.random() * 1500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [matchId, refreshKey]);

  return (
    <section className="scorecard" aria-labelledby="scorecard-title">
      <h2 id="scorecard-title">Scorecard</h2>
      {failed && (
        <p className="error" role="alert">
          Could not update the scorecard.
        </p>
      )}
      {!innings && !failed && <p>Loading...</p>}
      {innings?.length === 0 && <p>No balls yet.</p>}

      {innings?.map((inn) => (
        <details
          key={inn.innings}
          open={inn.innings === innings.at(-1).innings}
        >
          <summary>
            {inn.battingTeam}: {inn.runs}/{inn.wickets} ({inn.overs} ov)
          </summary>
          <Table
            title="Batting"
            heads={["Batter", "R", "B", "4s", "6s"]}
            rows={inn.batters.map((b) => [
              b.out ? b.name : `${b.name}*`,
              b.runs,
              b.balls,
              b.fours,
              b.sixes,
            ])}
          />
          <Table
            title="Bowling"
            heads={["Bowler", "O", "R", "W"]}
            rows={inn.bowlers.map((b) => [b.name, b.overs, b.runs, b.wickets])}
          />
        </details>
      ))}
    </section>
  );
}
