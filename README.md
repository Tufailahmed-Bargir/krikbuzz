# Krikbuzz Live

First working slice of the India AI Open project. The public demo is a five-over, two-innings simulation. The initial score is server-rendered. The browser resumes from the last applied sequence, using HTTP recovery if a socket cannot open. The preview is marked noindex until the full public experience is ready.

## Development

Use Node 24.13+ and Bun. Provide a dedicated PostgreSQL database and TCP Redis with Pub/Sub. Copy `.env.example` to `.env` and set the database URL, Redis URL, an environment-specific stream namespace and a randomly generated cron secret. Keep secrets out of Git. Use the unpooled Neon endpoint for DIRECT_URL in hosted environments. Leave DIRECT_URL empty when the local database needs no separate migration endpoint.

```sh
bun install --frozen-lockfile
bun run db:deploy
bun run simulator
```

In another terminal run `bun run dev` for HTTP development. For the actual upgrade route use [Vercel CLI development](https://vercel.com/docs/functions/websockets) with `vercel dev` in a linked development project. Plain Next.js dev and start lack the Vercel upgrade context. The standalone simulator command runs the same engine locally. It is unnecessary on Vercel.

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

## Scope

Auth, admin controls, predictions, chat, AI and bonus features are subsequent phases. The current simulation covers simplified wides, no-balls, free hits, strike changes and a five-over chase. Player identifiers are numeric. No external sports data is used.
