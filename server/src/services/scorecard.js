// Pure functions: balls of ONE innings in, scorecard out. No database calls.

const BOWLER_WICKETS = ["bowled", "caught", "lbw", "stumped"];

export function buildScorecard(balls) {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const batters = {};
  const bowlers = {};

  for (const b of balls) {
    runs += b.runs + b.extras;
    if (b.isLegal) legalBalls++;
    if (b.wicket) wickets++;

    const batter = (batters[b.batter] ??= {
      name: b.batter,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      out: false,
    });
    batter.runs += b.runs;
    if (b.extraType !== "wide") batter.balls++; // a wide is not a ball faced
    if (b.runs === 4) batter.fours++;
    if (b.runs === 6) batter.sixes++;
    if (b.wicket?.playerOut === b.batter) batter.out = true;

    const bowler = (bowlers[b.bowler] ??= {
      name: b.bowler,
      legalBalls: 0,
      runs: 0,
      wickets: 0,
    });
    if (b.isLegal) bowler.legalBalls++;
    // byes and leg byes are not charged to the bowler
    const charged =
      b.extraType === "wide" || b.extraType === "noball" ? b.extras : 0;
    bowler.runs += b.runs + charged;
    if (b.wicket && BOWLER_WICKETS.includes(b.wicket.kind)) bowler.wickets++;
  }

  return {
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: legalBalls ? Number(((runs * 6) / legalBalls).toFixed(2)) : 0,
    batters: Object.values(batters),
    bowlers: Object.values(bowlers).map((b) => ({
      ...b,
      overs: formatOvers(b.legalBalls),
    })),
  };
}

export function formatOvers(legalBalls) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}
