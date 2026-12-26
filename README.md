# Krikbuzz Live

A mobile-first live cricket match centre with AI commentary, match Q&A and chat moderation.

**Live demo:** https://krikbuzzlive-pz3y.onrender.com
(Free hosting: the first request after a long idle period can take about a minute.)

The demo match (`demo`) is played by a built-in ball simulator, one ball every 2.5 seconds, looping forever.

## Test logins

| Role  | Email                | Password       |
| ----- | -------------------- | -------------- |
| Fan   | `fan@krikbuzz.test`  | `KrikFan@2027` |
| Admin | `admin@krikbuzz.com` | `Admin@225`    |

These are demo-only accounts. The admin role can only bowl the next ball
(`POST /api/matches/demo/simulate`).

## Feature status

| Requirement                                                        | Status                                                  |
| ------------------------------------------------------------------ | ------------------------------------------------------- |
| M1 Sign up, log in, fan and admin roles                            | Done                                                    |
| M2 Sequenced balls, scoreboard, scorecard                          | Done                                                    |
| M3 WebSocket fan-out and replay on reconnect                       | Done                                                    |
| M4 Over predictions and leaderboard                                | Done                                                    |
| M5 Chat with rate limit and AI moderation                          | Done                                                    |
| M6 AI commentary and "Ask the match"                               | Done                                                    |
| M7 Mobile layout, loading/empty/error states, accessibility basics | Done                                                    |
| G1 Redis pub/sub across 2 instances                                | Not built                                               |
| G2 AI innings summary                                              | Not built                                               |
| Bonus: PWA with offline scorecard                                  | Done                                                    |
| Bonus: voice "Ask the match"                                       | Done (browsers with speech recognition, such as Chrome) |
| Bonus: wicket push notifications                                   | Not built                                               |

Also included: password reset by email.

## Tech stack

| Part     | Used                                                          |
| -------- | ------------------------------------------------------------- |
| Client   | React 19, Vite, react-hook-form                               |
| Server   | Node.js, Express 5, `ws`                                      |
| Database | MongoDB Atlas, Mongoose                                       |
| AI       | Groq, with Gemini as fallback                                 |
| Email    | Mailjet HTTPS API                                             |
| Hosting  | Render (one service serves both the API and the built client) |

## Architecture

```
Simulator --> MongoDB (balls) --> WebSocket hub --> browsers
                   |                    ^
                   |                    |  commentary (sent later), chat
                   v                    |
             REST API (auth, matches, predictions, chat, ask) <--> LLM
```

- Balls are the single source of truth. Scores and scorecards are calculated from them.
- Every ball has an increasing `seq` number, used for ordering and replay.
- AI work never delays a ball: it is published first and commentary follows.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the data model, trade-offs and known limitations.

## Run locally

Requires Node.js 22 and a MongoDB connection string.

```bash
# terminal 1: API on http://localhost:5000
cd server
npm install
npm run dev

# terminal 2: client on http://localhost:5173
cd client
npm install
npm run dev
```

Copy `server/.env.example` to `server/.env` and fill it in:

| Variable                                             | Needed for     | Notes                             |
| ---------------------------------------------------- | -------------- | --------------------------------- |
| `MONGO_URI`                                          | required       | MongoDB connection string         |
| `JWT_SECRET`                                         | required       | long random string                |
| `GROQ_API_KEY`                                       | AI features    | optional `GROQ_MODEL`             |
| `GEMINI_API_KEY`                                     | AI fallback    | optional `GEMINI_MODEL`           |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`                      | admin account  | password of at least 8 characters |
| `MJ_APIKEY_PUBLIC`, `MJ_APIKEY_PRIVATE`, `MAIL_FROM` | password reset | verified Mailjet sender           |
| `CLIENT_URL`                                         | password reset | base URL used in the email link   |
| `BALL_INTERVAL_MS`                                   | optional       | default 2500                      |
| `PORT`                                               | optional       | default 5000                      |

Without AI keys the app still works: commentary uses templates, moderation uses the word list
and Ask understands only simple questions.

Create the admin account (from `server/`):

```bash
node scripts/seedAdmin.js
```

## API

Protected routes need `Authorization: Bearer <token>`.

| Method and path                          | Auth  | Purpose                                                  |
| ---------------------------------------- | ----- | -------------------------------------------------------- |
| `GET /api/health`                        | -     | `{"status":"ok"}`                                        |
| `POST /api/auth/signup`                  | -     | `{email, password, name}` returns `{token, user}`        |
| `POST /api/auth/login`                   | -     | `{email, password}` returns `{token, user}`              |
| `GET /api/matches`                       | -     | list matches                                             |
| `GET /api/matches/:id/balls?since=<seq>` | -     | `{balls}` after `seq`                                    |
| `POST /api/matches/:id/predictions`      | fan   | `{innings, over, bucket}`, bucket `0-5`, `6-10` or `11+` |
| `GET /api/matches/:id/leaderboard`       | -     | top 20                                                   |
| `POST /api/matches/:id/chat`             | fan   | `{text}`; `422` if blocked, `429` if too fast            |
| `POST /api/matches/:id/ask`              | fan   | `{question}` returns `{answer}`                          |
| `POST /api/matches/:id/simulate`         | admin | bowl the next ball now                                   |

Additional routes used by the client:

| Method and path                         | Auth | Purpose                       |
| --------------------------------------- | ---- | ----------------------------- |
| `GET /api/matches/:id`                  | -    | match, scorecards, last `seq` |
| `GET /api/matches/:id/predictions/next` | -    | the over open for predictions |
| `GET /api/matches/:id/predictions/mine` | fan  | my recent predictions         |
| `GET /api/matches/:id/chat`             | -    | last 50 messages              |
| `POST /api/auth/forgot-password`        | -    | email a reset link            |
| `POST /api/auth/reset-password`         | -    | `{token, password}`           |

### WebSocket

`/ws?matchId=demo&since=<seq>`

Messages have a `type`: `ball` (with `seq`), `commentary` (for an earlier `seq`) or `chat`.
With `since`, all newer balls are replayed in order before live ones.

## Tests

From `server/`:

```bash
npm test                # 8 unit tests, no database or API key needed
npm run test:contract   # 9 contract tests against a running server
```

To test a deployment, set `BASE_URL` first (PowerShell: `$env:BASE_URL="https://..."`).
The contract tests create test users and chat messages in that server's database.

Result on the live deployment: 9/9 passing. With 50 WebSocket clients, the worst gap between the
first and last client receiving the same ball was 40 ms in one run and 0 ms in another.

## Deployment (Render)

- Build: `npm ci --prefix client --include=dev && npm run build --prefix client && npm ci --prefix server`
- Start: `npm start --prefix server`
- Health check: `/api/health`

## Project structure

```
client/src/    pages, components, hooks (WebSocket), context (auth), api
server/src/    routes, models, middleware, realtime, simulator, services, ai
server/tests/  unit and contract tests
```

## AI Usage Log

**AI tool used:** Claude (Anthropic), as a coding assistant.

| Stage | How AI was used | My contribution |
|---|---|---|
| Planning & architecture | Analysed requirements and suggested designs. | Prioritised features and finalised architecture and technical choices. |
| Development | Generated server, client and integration code. | Guided implementation, reviewed code and integrated modules. |
| Debugging | Explained errors and suggested fixes. | Investigated issues, applied fixes and verified results. |
| Testing | Suggested test cases and helped debug failures. | Ran unit and contract tests and validated application behaviour. |
| UI & deployment | Suggested layouts and deployment steps. | Refined UI, configured services and deployed the application. |
| Documentation | Drafted README and architecture docs. | Reviewed and corrected them for technical accuracy. |

**Overall:** I used AI to accelerate development, while taking ownership
of planning, technical decisions, architecture, integration, debugging,
testing and final delivery.


### Where AI Output Was Wrong and Had to Be Fixed

- **Incorrect cricket context:** AI commentary confused batter and bowler roles and described a four as going "over the fence". Added role-swap and phrase checks in `isGrounded`, with template fallback.
- **Too many LLM calls:** Commentary requests hit rate limits (429). Implemented 10-ball batching, saved generated lines in MongoDB and added Gemini fallback.
- **Batch response mismatch:** Expected one line per ball, causing line-count errors. Added ball indices to match each response with its original delivery.
- **Old tokens remained valid:** Previously issued tokens could still access accounts after a password reset. Added `passwordChangedAt` validation to reject older tokens.
- **Disguised abusive words:** Variations like `f u c k` and `fuuuck` could bypass moderation. Added text normalisation before blocked-word matching.
- **LLM dependency in Ask Match:** Basic questions could fail when the LLM was unavailable. Added keyword-based fallback for supported questions.

**AI inside the product:** Groq, with Gemini as fallback, for commentary, question
classification and chat moderation.
