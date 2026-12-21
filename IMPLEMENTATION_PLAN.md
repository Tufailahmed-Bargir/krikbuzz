# Krikbuzz Live implementation plan

**Scope.** One Next.js 16.3 App Router application, one public origin, one Vercel project. All application logic runs in TypeScript 7 inside Next.js. No separate API server, custom Node server, persistent worker deployment or browser-driven simulator. Managed infrastructure provides storage, scheduling, messaging and inference. This is a design for validation. No infrastructure has been provisioned.

**First decision.** Prove the live path on Vercel before investing in the full UI. The two hardest checks are a delivery at least every three seconds with zero viewers and delivery to all 50 connected clients within one second. These are separate measurements. A replay after a stall cannot turn a failed timing test into a pass.

## 1. System boundaries

| Component                          | Responsibility                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Next.js Server Components          | Initial match snapshot, recent deliveries, standings, accessible public HTML and metadata                           |
| Client Components                  | One socket per active match view, ordered updates, forms, notifications, voice and offline support                  |
| Next.js Route Handlers             | Exact REST contract, WebSocket upgrade, protected scheduler, asynchronous jobs and health checks                    |
| Neon PostgreSQL through Prisma     | Authoritative delivery log, match state, accounts, predictions, points, chat and pending work                       |
| Managed Redis with TCP/TLS Pub/Sub | Cross-instance fan-out, distributed rate limits and short-lived presence. No dependency on Redis history for replay |
| Vercel Fluid compute and Cron      | Bounded, overlapping simulation runs. Assume Pro for native minute scheduling                                       |
| LLM provider and Web Push          | Server-side commentary, moderation, grounded questions, highlights and opted-in wicket notifications                |

Use Bun for dependency management, scripts and tests. Use the Vercel Node.js runtime for server routes. Keep functions, database and Redis in nearby regions. Start with one write region. Use pooled database connections and a dedicated Redis subscriber connection per active hub instance. Verify Redis supports long-lived subscriptions before selecting a plan.

Keep routes thin. Place server-only modules for scoring, simulation, identity, predictions, moderation, AI and events under `features/`. Put database and provider clients under `lib/`, UI primitives under `components/ui/`, migrations under `prisma/` and contract and load tests under `tests/`. Share validated Zod event schemas between client and server. Never import server secrets into the browser.

## 2. Always-running demo on Vercel

### Platform constraints

[Vercel Cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing) allow minute schedules on Pro and daily schedules on Hobby. [Cron timing and failure handling](https://vercel.com/docs/cron-jobs/manage-cron-jobs) permit jitter and overlapping executions. Failed invocations receive no automatic retry. [Function durations](https://vercel.com/docs/functions/configuring-functions/duration) are finite even with Fluid compute. A timer started at module load or after returning an HTTP response cannot own the demo.

### Proposed operating parameters

| Parameter       | Starting value                                     | Reason                                                                          |
| --------------- | -------------------------------------------------- | ------------------------------------------------------------------------------- |
| Public match ID | `demo`                                             | Stable across seasons, restarts and innings                                     |
| Target interval | 2 seconds                                          | Leaves one second of margin for scheduling and writes                           |
| Wake-up         | Every minute, `* * * * *`                          | Starts a replacement while earlier invocations are still active                 |
| Work window     | 190 seconds per request                            | Covers normal scheduling jitter and one skipped minute under typical conditions |
| Route maximum   | 240 seconds                                        | Leaves shutdown headroom. Verify actual project limit                           |
| Arbitration     | One unique database slot per match per two seconds | Overlapping invocations can race safely                                         |

1. Seed `demo` once with a UTC epoch, deterministic seed, rules version, current cycle, next slot and next sequence. Deploy migrations before enabling the production cron. Confirm the first authenticated invocation runs before sharing the link. Preview environments use isolated data and no production schedule.
2. Vercel Cron calls `GET /api/internal/simulator` with the configured cron bearer secret. Reject unauthenticated requests. Disable caching and redirects. Keep the request open and await the loop until its work deadline. Give each invocation a run ID. Do not launch untracked work after responding.
3. Read database time to compute the current slot. Sleep to absolute deadlines, recalibrating periodically to avoid accumulated timer drift. All active runs attempt the same due slot. Use a short Prisma transaction with an optimistic conditional update on the expected match revision and next slot. Only the winner advances the state. A loser reloads the cursor and sleeps. No long transaction spans a timer or network call.
4. In that transaction generate the delivery deterministically from seed, cycle and slot. Persist the ball, increment the permanent sequence, update score and prediction locks, settle completed overs and write durable events and AI jobs. Enforce unique match/slot and match/sequence constraints. A failed transaction leaves the slot available for retry.
5. Immediately after commit publish the ball to Redis, then mark its outbox event sent. Prioritize ball events above all other work. A crash between publish and acknowledgement can duplicate an event. Consumers deduplicate by sequence or event ID. Other runs scan overdue unpublished rows and retry with bounded backoff. AI, chat and push work never block the next tick.
6. At innings end, enqueue the summary and switch sides. Start the next cycle immediately after the chase, all-out or final over. Keep `demo` and its sequence continuous. Version the roster and persist the completed result. The next delivery remains due on the normal clock.
7. On timeout, restart or deploy, the next invocation resumes from persisted state. Rebuild missing slots in small ordered batches, recording both scheduled and actual timestamps. Announce recovery and report any gap over three seconds. Do not invent on-time timestamps. After a prolonged outage prioritize restoring the ordered feed and alert on AI backlog.

**Example handoff.** A starts at 00:00, B at 01:00 and C at 02:00. At 02:02 all three may attempt the same slot. One transaction succeeds. At 03:10 A exits while B and C continue. No viewers or admin calls are needed. This design trades redundant conditional writes for quick failover without waiting for a lease to expire.

**Failure boundary.** No hard uninterrupted three-second guarantee exists on bounded functions. A platform outage, exhausted quota, prolonged scheduler delay or unavailable database can break cadence. Monitor actual commit gaps externally. Alert when no run is active, when a gap exceeds three seconds or when outbox lag approaches one second. Provide an authenticated restart procedure and document incidents. If the hosted soak fails, try an independent signed wake-up schedule against the same route. A strict infrastructure guarantee would require reconsidering the hosting constraint.

**Hobby alternative.** Use a [QStash minute schedule](https://upstash.com/docs/qstash/features/schedules) to call a signature-verified Next.js POST handler that runs the same engine. Verify publisher timeout, retries, runtime allowance and charges first. If the publisher cannot hold a long request, acknowledge only after handing off to a supported durable execution mechanism. Never depend on Hobby Cron alone. No paid plan is assumed to be authorized.

**Cost gate.** At two seconds per delivery expect 43,200 balls per day, about 1.30 million per 30 days, 1,440 cron starts daily and roughly 3.17 concurrent simulation requests on average. Budget for database writes, overlap, function memory time, Redis commands, AI tokens, queue retries and egress through 31 January. Measure one hour of real usage and extrapolate before enabling continuous operation. Set spend alerts and check provider quotas. Do not silently reduce the required cadence.

## 3. Public contract and access

Use the exact paths below with no trailing redirect. Validate bodies, query strings and IDs using Zod. Preserve specified JSON shapes. Document choices for unspecified fields in contract fixtures. Keep public reads usable in an incognito browser.

| Method and path                            | Contract and checks                                                                                                                                         |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET `/api/health`                          | Public 200 with exactly `{"status":"ok"}`. Detailed readiness and metrics stay private                                                                      |
| POST `/api/auth/signup`                    | Accept email, password and name. Return token and safe user. New accounts are fans                                                                          |
| POST `/api/auth/login`                     | Accept email and password. Return token and safe user. Generic invalid-credential error                                                                     |
| GET `/api/matches`                         | List matches including `demo`, current score, innings, cycle and snapshot sequence                                                                          |
| GET `/api/matches/:id/balls?since=<seq>`   | Return `{"balls":[...]}` with every later delivery in ascending order. Stream large JSON arrays in bounded database batches through a fixed high-water mark |
| GET upgrade `/ws?matchId=<id>&since=<seq>` | Native WebSocket. Each delivery includes `type: "ball"` and an increasing integer `seq`. Replay first                                                       |
| POST `/api/matches/:id/predictions`        | Bearer auth. Accept innings, over and bucket exactly `0-5`, `6-10` or `11+`. Reject duplicates and closed windows                                           |
| GET `/api/matches/:id/leaderboard`         | Public ordered standings with rank, name, points and current cycle                                                                                          |
| POST `/api/matches/:id/chat`               | Bearer auth. Accept text. Return 422 for abuse and 429 for rate limiting                                                                                    |
| POST `/api/matches/:id/ask`                | Accept question and return `{"answer":"..."}`. Allow rate-limited public questions                                                                          |
| POST `/api/matches/:id/simulate`           | Require admin. Trigger the same idempotent due-slot check. Never create a second clock                                                                      |

Add documented read endpoints for chat history, scorecards, highlights and current-user picks, plus protected push subscription management. Keep internal job endpoints separate from public admin permissions. Test 400, 401, 403, 404, 409, 422, 429 and provider failures as applicable.

## 4. Data model and cricket rules

| Records                                 | Invariants and indexes                                                                                                                                                |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User, Auth.js adapter records, ApiToken | Unique normalized email, password hash, server-owned role, token digest, expiry and revocation                                                                        |
| Match, Cycle, Innings, Player           | Stable public match ID, revision, UTC epoch, slot, sequence, roster, sides, target, striker, non-striker and bowler                                                   |
| Ball, ScoreSnapshot                     | Unique match/sequence and match/slot. Store cycle, innings, over, legal-ball count, batter, bowler, bat runs, extras, dismissal, totals, timestamps and rules version |
| Prediction, ScoreAward, Standing        | Unique fan/cycle/innings/over, one award per pick, indexed cycle/points. Keep historical results                                                                      |
| ChatMessage, Commentary, Summary        | Match/time index, moderation outcome, one line per ball and one summary per innings                                                                                   |
| Outbox, Job, PushSubscription           | Unique event or job key, attempts, next retry, lease expiry and delivery status. Restrict subscription access by owner                                                |

Use a short two-innings demo with five overs per side and a documented simplified ruleset. Wides and no-balls add extras without consuming a legal delivery. Six legal deliveries complete an over. Track batter runs separately, rotate strike correctly, cap wickets at ten, stop a successful chase immediately and handle ties. Display overs as quotient and remainder. Calculate run rate as total runs times six divided by legal balls, with a safe zero-ball display. Reconstruct snapshots from the immutable delivery log in tests.

Keep full replay history through judging. Test large replay requests against real function time and payload limits. Let the UI bootstrap from a recent snapshot instead of repeatedly requesting the entire history. Never silently truncate the contracted replay.

## 5. Mandatory features and acceptance criteria

### M1. Authentication and roles — 10 points

- Use Auth.js with the Prisma adapter for web sign-in and a shared credentials verifier for the required REST endpoints. Use a compatible credentials session strategy. Hash passwords with a maintained Argon2id implementation. Issue random, expiring opaque bearer tokens and store only their digests. Never persist bearer tokens in localStorage.
- Resolve both session and bearer identities through one server authorization layer. Check current database roles on privileged actions. Validate origins for cookie mutations, rate-limit login and redact secrets. Provision admin separately. Test direct role injection, expired tokens, revocation and fan denial on simulation.

### M2. Live feed and model — 12 points

- Render a consistent server snapshot and initial recent feed, then connect from its exact sequence. Display runs, wickets, legal overs, run rate, striker, bowler, target and delivery chips. Link each commentary line to its delivery.
- Unit-test fixed sequences including extras, a wicket, strike changes, over boundaries and innings rollover. Compare incremental state to a full replay after every ball. Verify that restarts preserve sequence and score.

### M3 and G1. Realtime and two-instance scaling — 20 points plus good-to-have

- Implement `app/ws/route.ts` using the [Vercel WebSocket upgrade helper](https://vercel.com/docs/functions/websockets) from `@vercel/functions` 3.10.0 or later. Verify the exact public path on a deployment. Use native WebSocket frames. Handle function expiry with proactive reconnect, jittered retries and heartbeat checks.
- Each instance subscribes to Redis match channels before reading the database high-water mark. Buffer live messages during replay, send all rows after the requested cursor through that mark, discard duplicates, drain buffered rows in order and switch to live mode. Keep chat, standings and AI event IDs independent of ball sequence.
- Advance the client cursor only after applying a contiguous delivery. On a gap, buffer later events and repair from REST. On Redis interruption resubscribe and reconcile against the database, even if no next message arrives. Bound buffers and disconnect slow clients with a resumable cursor.
- Test 50 independent clients on the deployed URL. Measure each delivery from server creation to receipt with synchronized clocks and record maximum, p95, p99, missing, duplicate and reordered events. Require every connected client within one second. Disconnect clients across an over and verify exact ordered replay. Prove two distinct hub instance IDs receive the same events. If Vercel coalesces connections, use two isolated preview hubs sharing test Redis and test data and report that distinction.

### M4. Predictions and leaderboard — 15 points

- Offer only the next unstarted over. Use one-based innings and over numbers. Allow the next innings opener during the final over when predictable. Explain shortened innings and cycle boundaries in the UI. Include a countdown and server-confirmed lock state.
- Serialize submissions against the same match revision used by the first delivery, including a wide or no-ball. Reject stale or duplicate picks atomically. Attribute all extras to the over. Award 10 for exact, 3 for an adjacent bucket and 0 otherwise. Document this interpretation of “next one” and test the complete nine-case matrix.
- Settle once, including a terminal partial over under a documented policy. Broadcast standings after commit. Reset the visible board per cycle, retain history and use a deterministic tie-break. Race two simultaneous picks and replay settlement twice.

### M5. Fan chat — 10 points

- Use a shared Redis sliding window per user and match. Allow five messages in any ten seconds and return 429 on the sixth. Validate length, normalize input and render plain text only.
- Moderate before storage or broadcast. Use an LLM verdict with validated output plus explicit abuse checks. Return 422 for abuse. On moderation outage return a retryable error and publish nothing. Verify the limit across both hubs, isolation between matches and reconnect history.

### M6 and G2. AI features — 18 points plus good-to-have

- Enqueue commentary transactionally for every ball. Have a separate bounded Next.js job handler claim jobs using expiring leases. Use a managed queue trigger or a second overlapping protected cron loop, with database retries and deduplication. Measure queue latency and provider throughput. Avoid a per-ball dependency on a successful model call.
- Provide only that delivery’s facts to the model. Require one short line, validate names, numbers and event type, retry invalid output and attach it by sequence. Show a labeled factual placeholder while pending. Track unresolved jobs separately from real AI completions. Reuse validated lines only for identical fact sets if permitted.
- For Ask the Match, map the question to an allowlisted intent, then compute the answer from stored deliveries at a fixed sequence. Support top scorer, score, run rate, wickets, recent overs, target and player totals. Render numbers from verified query results. Refuse unknown facts, future predictions and unsupported questions. Never execute generated SQL. Test ties, missing data, prompt injection and invented statistics.
- On innings closure calculate candidate highlights from persisted facts. Ask the model for a short summary and exactly three valid highlight references. Validate and publish once. Test a short chase and sparse innings without inventing milestones.

### M7. Product quality — part of 15 engineering points

- Mobile-first match view with a compact score header, live/reconnecting/offline indicator and tabs for feed, scorecard, predictions, standings, chat and Ask. On desktop keep the score and feed visible alongside interaction panels. Provide clear authentication prompts and preserve context after sign-in.
- Use Tailwind, shadcn/ui, Lucide, React Hook Form, Zod, Sonner and TanStack Query. Update cached data from one socket. Include skeletons, empty and error states, retry actions, keyboard navigation, visible focus, restrained live-region announcements and reduced motion.
- Check phone, tablet and desktop layouts, keyboard-only flows, screen reader behavior and contrast. Server-render public content. Verify unique metadata, canonical URLs, OG images, semantic headings, relevant structured data, sitemap, robots and Lighthouse SEO. Mark internal and preview pages noindex.

## 6. Bonus features — up to 30 points

| Feature     | Implementation                                                                                                                                                                       | Live proof                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Wicket push | Ask permission on user action, register a TypeScript-authored service worker, store subscriptions securely, use VAPID and deduplicate by wicket sequence. Remove expired endpoints   | Receive a wicket with the tab closed on a supported device. Verify unsubscribe and denied permission       |
| Offline PWA | Installable manifest, icons, versioned shell and IndexedDB scorecard snapshot with sequence and timestamp. Never cache private API responses. Clear user-specific data on logout     | Load online, go offline, reopen the scorecard, see stale time, reconnect and recover all missed deliveries |
| Voice Ask   | Feature-detect speech recognition, request microphone access on tap, show editable transcript and reuse the grounded Ask endpoint. Offer optional speech synthesis and text fallback | Test a spoken match question, denied permission and an unsupported browser                                 |

Ship all three where supported. The rubric lists a single bonus category. Do not assume 30 points per feature.

## 7. Delivery order and release gates

| Date, IST | Deliverable                                                                                          | Exit gate                                                                                                  |
| --------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 21 Dec    | Scaffold pinned stack, create fixtures, migrate schema, deploy protected simulator and socket spike  | Confirm upgrade, zero-viewer writes, handoff and measured costs. Begin continuous monitoring               |
| 22 Dec    | Auth, role checks, complete scoring engine, replay and two-hub fan-out                               | Pass contract, restart, race and initial 50-client tests                                                   |
| 23 Dec    | Match UI, predictions, leaderboard and moderated chat                                                | Complete a full cycle on two devices and verify scoring, isolation, limits and locks                       |
| 24 Dec    | AI commentary, Ask, summary and provider failure handling                                            | Compare responses with stored facts and demonstrate uninterrupted deliveries during provider outage        |
| 25 Dec    | Push, PWA, voice, accessibility, documentation and full regression                                   | Begin overnight production soak. Record evidence and address timing failures before adding polish          |
| 26 Dec    | Verify live URL in incognito, review repository history, rehearse walkthrough and prepare submission | Target completion before 11:59 PM IST because published dates conflict. Submit only with explicit approval |

Make meaningful commits as each tested slice lands. Do not fabricate history. Run Prettier, `bun run lint`, `bun run typecheck`, `bun test` and `bun run build` before each release. Add deployed contract, browser and WebSocket tests using TypeScript. Isolate destructive fixtures from production.

### Minimum evidence before submission

- Zero viewers for at least 30 minutes spanning many handoffs. Query persisted timestamps afterward. Repeat overnight. Verify maximum actual delivery gap, sequence continuity, no duplicate slots and uninterrupted innings rollover.
- Force an invocation exit, skip a schedule, race duplicate calls and perform a rolling deploy. Simulate Redis disconnect, provider timeout and database unavailability in staging. Record both recovered data and failed latency windows.
- Run 50 live clients for at least 15 minutes across multiple socket expirations. Compare received sequences to database truth. Record worst latency and verify the replay/live transition under concurrent writes. Confirm the exact public URL needs no Vercel login.
- Prepare `README.md` with setup, environment reference, safe demo logins, feature status, AI usage log and test commands. Include `.env.example` with placeholders. Prepare `ARCHITECTURE.md` with diagram, model, timing evidence, costs, limitations, failure recovery and trade-offs.
- Confirm the public repository was created after the unlock, contains genuine commits across the build window and has no secrets in history. Prepare the live URL, repository URL and three-line summary within 600 characters. Links lock on submission. Monitor the deployment through 31 January.
- Rehearse the 20-minute walkthrough. Trace one missed ball through replay, one question through verified aggregation and one prediction through locking. Explain how 100,000 fans affect socket capacity, broadcast bandwidth, reconnect bursts, database replay and AI costs. Describe sharding and shared snapshot caching without claiming untested capacity.

## 8. Decisions to verify before implementation

- Confirm Vercel plan, region, WebSocket beta availability, cron budget, Neon and Redis quotas, LLM rate limits and push credentials. The initial stack assumes Pro for native scheduling. Verify the actual project configuration before provisioning anything.
- The [signed-in brief](https://placement.acciojob.com/aiopen/) says 27 December, while the [public rules](https://acciojob.com/aiopen/rules.html) say 26 December. Both list 11:59 PM IST. Plan around the earlier cutoff until clarified.
- The brief leaves demo length, tie-breaking, partial overs, repeated cycles and some JSON fields unspecified. Treat the choices above as documented assumptions, validate against any organizer fixtures and preserve all named endpoints and fields.
