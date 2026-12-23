// Generates a full match as a list of balls.
// Same seed = same match, so AI commentary can be cached across loops.

const OVERS = 20;

export const TEAMS = [
  {
    name: "Delhi Dynamos",
    players: [
      "Arjun Rao",
      "Kabir Sethi",
      "Nikhil Bose",
      "Rohan Iyer",
      "Dev Malhotra",
      "Sameer Khan",
      "Ishaan Nair",
      "Varun Gill",
      "Aditya Sen",
      "Manav Joshi",
      "Harsh Vora",
    ],
  },
  {
    name: "Mumbai Mariners",
    players: [
      "Vihaan Shah",
      "Aarav Menon",
      "Yash Kulkarni",
      "Zaid Ali",
      "Karan Bhatt",
      "Neel Desai",
      "Ritvik Das",
      "Pranav Pillai",
      "Omkar Jadhav",
      "Tanay Roy",
      "Faiz Ahmed",
    ],
  },
];

// small seeded random number generator (mulberry32)
function createRandom(seed) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomOutcome(random) {
  const r = random();
  const outcome = {
    runs: 0,
    extras: 0,
    extraType: null,
    isLegal: true,
    isWicket: false,
  };

  if (r < 0.04)
    return { ...outcome, extras: 1, extraType: "wide", isLegal: false };
  if (r < 0.05)
    return { ...outcome, extras: 1, extraType: "noball", isLegal: false };
  if (r < 0.07) return { ...outcome, extras: 1, extraType: "legbye" };
  if (r < 0.12) return { ...outcome, isWicket: true };
  if (r < 0.45) return outcome; // dot ball
  if (r < 0.72) return { ...outcome, runs: 1 };
  if (r < 0.8) return { ...outcome, runs: 2 };
  if (r < 0.81) return { ...outcome, runs: 3 };
  if (r < 0.93) return { ...outcome, runs: 4 };
  return { ...outcome, runs: 6 };
}

function generateInnings(innings, batting, bowling, random, target) {
  const balls = [];
  const bowlers = bowling.players.slice(-5); // 5 bowlers x 4 overs
  let striker = batting.players[0];
  let nonStriker = batting.players[1];
  let nextBatter = 2;
  let total = 0;
  let wickets = 0;

  for (let over = 1; over <= OVERS; over++) {
    const bowler = bowlers[(over - 1) % bowlers.length];
    let legal = 0;

    while (legal < 6) {
      const { isWicket, ...outcome } = randomOutcome(random);
      const kind = ["bowled", "caught", "lbw"][Math.floor(random() * 3)];

      balls.push({
        innings,
        over,
        ball: legal + 1,
        battingTeam: batting.name,
        batter: striker,
        bowler,
        ...outcome,
        wicket: isWicket ? { kind, playerOut: striker } : null,
      });

      total += outcome.runs + outcome.extras;
      if (outcome.isLegal) legal++;

      if (isWicket) {
        wickets++;
        if (wickets === 10) return { balls, total }; // all out
        striker = batting.players[nextBatter++];
      }

      // batters cross on odd runs that were actually run
      const ran =
        outcome.runs + (outcome.extraType === "legbye" ? outcome.extras : 0);
      if (ran % 2 === 1) [striker, nonStriker] = [nonStriker, striker];

      if (target && total >= target) return { balls, total }; // chase complete
    }

    [striker, nonStriker] = [nonStriker, striker]; // end of over
  }

  return { balls, total };
}

export function generateMatch(seed = 42) {
  const random = createRandom(seed);
  const [first, second] = TEAMS;
  const one = generateInnings(1, first, second, random);
  const two = generateInnings(2, second, first, random, one.total + 1);
  return [...one.balls, ...two.balls];
}
