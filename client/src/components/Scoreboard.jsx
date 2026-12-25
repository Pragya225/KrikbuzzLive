function totals(balls) {
  const runs = balls.reduce((sum, b) => sum + b.runs + b.extras, 0);
  const wickets = balls.filter((b) => b.wicket).length;
  const legal = balls.filter((b) => b.isLegal).length;
  return {
    runs,
    wickets,
    legal,
    overs: `${Math.floor(legal / 6)}.${legal % 6}`,
    runRate: legal ? ((runs * 6) / legal).toFixed(2) : "0.00",
  };
}

export default function Scoreboard({ balls }) {
  const latest = balls.at(-1);
  if (!latest) return <p>Waiting for the first ball...</p>;

  const current = totals(balls.filter((b) => b.innings === latest.innings));
  const target =
    latest.innings === 2
      ? totals(balls.filter((b) => b.innings === 1)).runs + 1
      : null;
  // announce only wickets and ends of overs, not every ball
  const score = `${current.runs} for ${current.wickets}`;
  let announcement = "";
  if (latest.wicket) announcement = `Wicket! ${latest.battingTeam} ${score}`;
  else if (latest.isLegal && current.legal % 6 === 0) {
    announcement = `End of over ${current.legal / 6}. ${latest.battingTeam} ${score}`;
  }

  return (
    <section className="scoreboard" aria-labelledby="score-title">
      <h2 id="score-title">{latest.battingTeam}</h2>
      <p className="score">
        {current.runs}/{current.wickets} <span>({current.overs} ov)</span>
      </p>
      <p>Run rate: {current.runRate}</p>
      {target && (
        <p>
          {current.runs >= target
            ? "Target reached"
            : `Need ${target - current.runs} from ${120 - current.legal} balls`}
        </p>
      )}
      <p className="sr-only" role="status">
        {announcement}
      </p>
    </section>
  );
}
