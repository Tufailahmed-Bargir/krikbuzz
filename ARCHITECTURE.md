# Krikbuzz Live architecture

One Next.js App Router deployment serves the web UI, REST handlers, scheduler and WebSocket hub. The simulator runs without a browser connection.

```mermaid
flowchart TD
  C[Vercel Cron] --> S[Simulator route]
  S --> P[(PostgreSQL via Prisma)]
  P --> O[Unpublished deliveries]
  O --> R[Redis Pub/Sub]
  R --> A[Hub instance A]
  R --> B[Hub instance B]
  A --> W[Fans]
  B --> W
  W --> H[Next.js route handlers]
  H --> P
  H --> R
  H --> M[LLM]
  S --> J[Commentary and highlights]
  J --> M
  J --> P
  S --> N[Web Push]
```

## Persistence and ordering

- Match owns an immutable epoch, an increasing sequence and the scoring state for the next delivery. A cycle contains two innings of up to five overs each. Ball holds the actual event, scheduled time, insertion time and outbox status. A unique sequence and schedule per match prevent duplicate writes.
- Every minute a protected cron starts a 190-second invocation. Workers use database time and compete for a revision in a transaction. Only one writes a given delivery. AI and notification jobs run outside this transaction. When the platform stalls, missed slots are reconstructed in order. Their actual delivery delay remains measurable.
- The server subscribes to Redis before reading its replay boundary. Each client receives database rows through that boundary before queued live messages. A gap requests another replay. Duplicate sequences are discarded. A periodic database check heals a missed final publication. Buffers are bounded and slow consumers reconnect with their last applied cursor.
- Auth.js credentials use JWT web sessions. REST clients use random expiring bearer tokens with only digests in PostgreSQL. Privileged requests check the current database role. User owns predictions, chat and push endpoints. Browser mutations without a bearer token require a same-origin request.
- Prediction uniqueness covers match, cycle, innings, over and user. The pick transaction locks the same revision as the simulator. Even an illegal first delivery closes the window. Completed or shortened overs settle once, including extras. The board groups points by fan, orders ties by user ID and starts over each cycle.

## AI and privacy

The model selects a commentary line from valid alternatives and three highlights from computed facts. Text is never interpolated as executable HTML. The question handler limits intents and builds answers from the stored scorebook. Unsupported questions get a refusal. For chat, moderation failures prevent publication. The provider receives chat content and questions, so configure a provider appropriate for that data. The service worker saves only a public score snapshot. Push subscriptions require an account and user permission.

## Scaling and trade-offs

The first bottlenecks at 100,000 fans are connection limits, fan-out bandwidth, replay bursts after function expiry and repeated database reads for interactive panels. Keep one Redis subscription per match per process. Coalesce public read models, cache standings by cycle, jitter reconnects, partition hot rooms and use backpressure. Separate long-running inference from the simulator if provider queues grow. Monitor published lag, active runs, queue age, Redis errors and worst client latency. The current notification claim is best effort and a transient provider failure can lose an alert.

A local loopback harness verifies hub behavior. It cannot prove Vercel latency, multiple production instances, sustained production capacity, notification delivery to a real device or continuous uptime. A deployment still needs a zero-viewer soak, a 50-client remote load test and a controlled reconnect across function expiry.
