const SHOWN = 30;
const EXTRA_LABELS = { wide: "Wd", noball: "Nb", legbye: "Lb", bye: "B" };

function outcome(ball) {
  if (ball.wicket) return { text: "W", label: "Wicket" };
  if (ball.extraType) {
    const text = `${ball.runs + ball.extras}${EXTRA_LABELS[ball.extraType]}`;
    return {
      text,
      label: `${ball.runs + ball.extras} runs, ${ball.extraType}`,
    };
  }
  return { text: String(ball.runs), label: `${ball.runs} runs` };
}

export default function BallFeed({ balls }) {
  const recent = balls.slice(-SHOWN).reverse(); // newest first

  return (
    <section className="feed" aria-labelledby="feed-title">
      <h2 id="feed-title">Ball by ball</h2>
      {!recent.length && <p>No balls yet.</p>}
      <ol>
        {recent.map((ball) => {
          const result = outcome(ball);
          return (
            <li key={ball.seq}>
              <span className="over">
                {ball.over - 1}.{ball.ball}
              </span>
              <span
                className={`result ${ball.wicket ? "wicket" : ball.runs === 4 ? "four" : ball.runs === 6 ? "six" : ""}`}
                role="img"
                aria-label={result.label}
              >
                {result.text}
              </span>
              <div>
                <p>
                  {ball.bowler} to {ball.batter}
                </p>
                {ball.commentary && (
                  <p className="commentary">{ball.commentary}</p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
