# Krikbuzz Live

A Next.js cricket match centre built for India AI Open. The public demo is a five-over, two-innings simulation. The initial score is server-rendered. The browser resumes from the last applied sequence, using HTTP recovery if a socket cannot open. Local and preview environments use noindex. Set SITE_URL to the canonical origin for production.

## Development

Use Node 24.13+ and Bun. Provide a dedicated PostgreSQL database and TCP Redis with Pub/Sub. Copy `.env.example` to `.env` and set the database URL, Redis URL, an environment-specific stream namespace and a randomly generated cron secret. Keep secrets out of Git. Use the unpooled Neon endpoint for DIRECT_URL in hosted environments. Leave DIRECT_URL empty when the local database needs no separate migration endpoint.

```sh
bun install --frozen-lockfile
bun run db:deploy
bun run simulator
```

In another terminal run `bun run dev` for HTTP development. For the actual upgrade route use [Vercel CLI development](https://vercel.com/docs/functions/websockets) with `ENABLE_WEBSOCKETS=true` and `vercel dev` in a linked development project. Plain Next.js dev and start lack the Vercel upgrade context. The standalone simulator command runs the same engine locally. It is unnecessary on Vercel.

## Verification

Use an isolated empty local database with a URL containing @127.0.0.1 and a local Redis instance. Stop any manual simulator first. These integration checks append deliveries, leave them available for inspection, and must run sequentially.

```sh
bun run lint
bun run typecheck
bun run test
bun run build
bun run test:simulator
bun run test:ws
bun run test:http
```

The simulator check races two runs. The WebSocket test uses a loopback transport to run the actual hub against PostgreSQL and Redis with 50 clients and one reconnect. The HTTP test starts the built app on loopback port 38127 and exercises the cron and public reads. These checks do not measure Vercel network latency. The TypeScript 7 compiler runs directly. The ESLint process alone loads the legacy TypeScript API required by typescript-eslint.

## Live operations

Set production-only credentials and apply Prisma migrations before enabling traffic. Use Vercel Fluid compute and a plan with minute cron scheduling. The GET handler at `/api/internal/simulator` requires the CRON_SECRET bearer token. Each invocation works for 190 seconds within a 240-second budget. The first invocation creates demo. Keep the database and broker near the compute region. Separate preview and production data.

The database clock determines two-second slots. Optimistic concurrency advances a sequence and appends the delivery in one transaction. Every row remains pending until published to Redis. Delivery is at least once and the hub discards duplicates, reconciles gaps and replays history through a fixed high-water mark. The demo sequence continues across innings and cycles. Use `/api/matches`, `/api/matches/demo/balls?since=0`, `/api/health` and `/ws?matchId=demo&since=0` to inspect the contract. For long-running installations start with a recent cursor.

A delayed invocation can reconstruct missing slots. This does not guarantee timely updates during an outage. Before submission measure the largest gap between actual inserts with zero viewers, test 50 remote clients across multiple socket expirations, and verify delivery across distinct function instances. Configure alerts for gaps over three seconds, publication lag and provider quotas.

## Feature status and test access

Registration defaults to a fan. Create a fresh account from the Sign in dialog, or use POST `/api/auth/signup` with email, password (8–128 characters) and name. Log in at POST `/api/auth/login` with email and password. REST requests use the returned token in the Authorization Bearer header. POST `/api/auth/logout` revokes that token. Browser sign-in uses Auth.js. No shared production passwords are published.

For a local admin, register a separate account and run `bun run tsx scripts/role.ts <email> admin` against the isolated development database. Use the same command with fan to remove admin privileges. Only admins can POST to `/api/matches/demo/simulate`. It checks one due slot and never forks the simulator. Tests generate throwaway identities and verify both roles.

- Predictions accept innings and over starting at one and a bucket of `0-5`, `6-10` or `11+`. GET the predictions endpoint to discover the target. Pass the optional cycle to reject stale submissions. Exact picks earn 10 and adjacent picks earn 3. Wides and no-balls lock the over. Standings restart on a new cycle. Append `?previous=1` to the leaderboard URL to view the last completed match.
- Chat accepts five messages per ten seconds. Abuse returns 422. If the model fails, chat returns 503 without publishing.
- Ask supports score, wickets, rate, target, leader, boundaries and latest ball. Responses use recorded data. The AI selects among grounded commentary options and chooses three computed highlights. Failed inference leaves a factual placeholder and a retryable delivery.
- Voice requires browser speech support. Offline access saves a public score snapshot after the first online visit. Wicket push requires sign-in, an active service worker, browser permission and VAPID configuration. Actual receipt needs a supported device.

## Additional setup

- Set AUTH_SECRET to a long random value. Only enable AUTH_TRUST_HOST on a trusted host. Vercel sets trusted host information automatically.
- Set LLM_URL to an OpenAI-compatible chat completions endpoint, LLM_MODEL to its model name and LLM_KEY to its server credential when required. For local testing use Ollama with qwen2.5:0.5b and its loopback /v1/chat/completions endpoint. Localhost is unavailable to a hosted deployment. Budget for up to 43,200 commentary jobs per day at the default cadence, plus chat, highlights and questions.
- Generate a separate key pair per environment with `bun run web-push generate-vapid-keys`. Set NEXT_PUBLIC_VAPID_KEY before building. Keep VAPID_PRIVATE_KEY server-only and set VAPID_CONTACT to a valid operator contact URL or mailto address.
- Use `bun run test:ui` after the HTTP test and production build. Chrome must be installed. The runner checks phone, tablet and desktop widths, signup, a browser session and offline recovery. The WebSocket harness uses two independent hub instances in one process.
- See [architecture and trade-offs](./ARCHITECTURE.md). Never use the local test configuration for production.

## AI usage log

Codex assisted with planning, schema and migrations, implementation, test design, troubleshooting and documentation. The runtime model is used for chat moderation, question classification, commentary selection and summary highlights. Local validation used synthetic data. Review the scoring transaction, replay cursor and inference boundaries before the walkthrough.
