# Architecture

## Diagram

```mermaid
flowchart LR
  subgraph Browser
    UI[React app]
    SW[Service worker]
  end
  subgraph Server["Node.js server (single instance on Render)"]
    API[Express REST API]
    HUB[WebSocket hub]
    SIM[Ball simulator]
    AI[AI services]
  end
  DB[(MongoDB Atlas)]
  LLM[Groq / Gemini]
  MAIL[Mailjet]

  UI -->|HTTPS| API
  HUB -->|balls, commentary, chat| UI
  SW -.->|offline scorecard| UI
  SIM -->|save ball| DB
  SIM -->|publish ball| HUB
  SIM -->|after publishing| AI
  AI -->|commentary| HUB
  API --> DB
  API --> AI
  API -->|chat message| HUB
  HUB -->|replay| DB
  AI --> LLM
  AI --> DB
  API -->|reset link| MAIL
```

Balls are the single source of truth: scores and scorecards are calculated from them.

## Data model

```mermaid
erDiagram
  USER ||--o{ PREDICTION : makes
  USER ||--o{ CHATMESSAGE : writes
  MATCH ||--o{ BALL : has
  MATCH ||--o{ PREDICTION : for
  MATCH ||--o{ CHATMESSAGE : has
  USER {
    ObjectId _id
    string name
    string email UK
    string passwordHash
    string role
    date passwordChangedAt
    string resetTokenHash
    date resetExpires
  }
  MATCH {
    string _id PK
    string title
    string status
    int cycle
    int innings
    int lockedOver
  }
  BALL {
    string matchId
    int seq
    int cycle
    int innings
    int over
    int ball
    string batter
    string bowler
    int runs
    int extras
    string extraType
    object wicket
    string commentary
  }
  PREDICTION {
    ObjectId userId
    string matchId
    int cycle
    int innings
    int over
    string bucket
    int points
  }
  CHATMESSAGE {
    string matchId
    ObjectId userId
    string name
    string text
  }
  COMMENTARYLINE {
    int _id "position in match script"
    string text
  }
```

| Index                                                       | Why                             |
| ----------------------------------------------------------- | ------------------------------- |
| `Ball {matchId, seq}` unique                                | ordering and replay             |
| `Ball {matchId, cycle, innings}`                            | scorecard of the current game   |
| `Prediction {userId, matchId, cycle, innings, over}` unique | one prediction per fan per over |
| `Prediction {matchId, cycle, innings, over}`                | scoring an over                 |
| `ChatMessage {matchId, createdAt}`                          | latest messages                 |
| `User {email}` unique                                       | one account per email           |

## Three key questions

### How does a reconnecting fan get the balls they missed?

1. Each ball is saved with an increasing `seq` before it is sent. `{matchId, seq}` is unique.
2. The client remembers the last `seq` it received and reconnects with `?since=<seq>`.
3. The server adds the socket to the room **first** and queues live messages for it.
4. It then reads all balls with `seq > since` from the database, sends them, and flushes the queue.

Joining the room before the query means a ball created during replay cannot slip through.
The server tracks the last `seq` sent on each socket, and the client skips old ones, so there are
no duplicates. The client retries with a delay of 1 to 10 seconds and also reconnects after
15 seconds of silence, because phones often lose the network without closing the socket.

### How is the AI stopped from inventing statistics?

**Ask the match:** the LLM only classifies the question (intent, player, innings) and returns JSON.
It never writes the answer. Code validates that JSON, calculates the numbers from stored balls and
fills a fixed template. Anything unsupported gets a refusal.

**Commentary:** the LLM receives only the facts of each ball. Code then rejects lines with numbers,
players or events that the ball does not support, and uses a template instead.

This is weaker than the Ask design: the check knows specific patterns, so an unusual wrong phrase
could still pass. Real errors found during development, such as the batter described as the bowler
or a four going "over the fence", led to new rules.

### What breaks first at 100,000 fans?

Chat fan-out. A ball every 2.5 seconds to 100,000 sockets is about 40,000 sends per second.
If only 1% of fans send one message every 10 seconds, that is 100 messages per second, or
10 million sends per second.

To fix it:

- Batch chat messages, show a sample, and add slow mode
- Run several WebSocket instances behind Redis pub/sub
- Move rate limit counters to Redis (they are in memory, per instance)

Also under pressure: every client fetching the scorecard and leaderboard after each over (needs
caching; a random delay only spreads the load), and the per-request password-change check
(needs a cache).

The current version runs as a single instance and does **not** include Redis.

## Trade-offs

**MERN with `ws`.** The contract needs a plain WebSocket URL, so Socket.IO was not used.

**Scores are not stored.** They are calculated from balls, so they cannot drift.

**Simulator.** The match script is generated from a fixed seed and the position comes from `seq`,
so a restart resumes where it stopped. Ticks are chained so two balls are never created at once.
Only the last 20 games are kept (about 5,000 balls).

**Predictions.** Only the next over is open. The lock is written before the first ball of an over is
saved, and checked again after inserting a prediction to close the race. A unique index gives one
prediction per fan per over. An over is scored with three bulk updates, and only unscored rows are
updated, so running it twice is safe. 10 points for the right bucket, 3 for the neighbouring one.

**Chat moderation.** A local word list runs first, then the LLM for context and Hinglish. If the
LLM is unavailable, chat keeps working with the word list only. This favours availability over
strictness. The message is passed to the model as data, which reduces prompt injection but does
not remove the risk.

**Commentary quota.** The same match repeats, so lines are generated 10 balls at a time and saved
in the database. After a rate limit error, generation pauses for 5 minutes.

**Auth.** The role is never read from the request. Input types are checked to block query
injection. Failed logins are limited. Admin routes read the role from the database. Changing the
password invalidates older tokens. The token is kept in `localStorage`, which is simple and fits the
Bearer contract, but is exposed if the site ever has an XSS flaw.

**Password reset.** Only a hash of the token is stored. Links expire after 15 minutes and work once.
The response is the same whether or not the email exists. Email goes through an HTTPS API because
the free host blocks SMTP ports.

## Known limitations

- Single server instance; rate limit counters reset on restart
- Predictions assume 20-over innings, which holds for the demo script
- The leaderboard adds up all repeats of the demo match
- Ask covers only the current game and a fixed set of question types
- `GET /balls?since=0` is not paginated
- Chat messages are never deleted
- No signup rate limit
- Voice input depends on browser support
- Offline mode shows the last saved scorecard only
- Not built: push notifications, AI innings summary, Redis scaling
