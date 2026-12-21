import "dotenv/config";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { WebSocket, WebSocketServer } from "ws";
import { createHub } from "@/features/match/hub";
import { runSimulator } from "@/features/match/simulator";
import { db } from "@/lib/db";
import { deliverySchema } from "@/features/match/scoring";

if (!process.env.DATABASE_URL?.includes("@127.0.0.1:"))
  throw new Error("Local test database only");
const server = new WebSocketServer({ host: "127.0.0.1", port: 0 });
await once(server, "listening");
const address = server.address();
assert.ok(address && typeof address !== "string");
const url = "ws://127.0.0.1:" + address.port + "/ws?matchId=demo&since=";
const hubs = [createHub(), createHub()];
let count = 0;
server.on("connection", (socket, request) => {
  const since = Number(
    new URL(request.url!, "http://localhost").searchParams.get("since"),
  );
  hubs[count++ % 2](socket, "demo", since);
});
await runSimulator(4500);
const match = await db().match.findUniqueOrThrow({ where: { id: "demo" } });
function listen(since: number) {
  const socket = new WebSocket(url + since);
  const received = new Map<number, number>();
  socket.on("message", (data) => {
    const ball = deliverySchema.parse(JSON.parse(data.toString()));
    assert.equal(ball.seq, since + received.size + 1);
    received.set(ball.seq, Date.now());
  });
  return { socket, received };
}
const clients = Array.from({ length: 50 }, () => listen(match.seq));
await Promise.all(clients.map((c) => once(c.socket, "open")));
const simulation = runSimulator(13500);
await sleep(4700);
const first = clients[0];
assert.ok(first.received.size >= 2);
const cursor = match.seq + first.received.size;
first.socket.close();
await sleep(4300);
const resumed = listen(cursor);
await simulation;
await sleep(500);
const deliveries = await db().ball.findMany({
  where: { matchId: "demo", seq: { gt: match.seq } },
  orderBy: { seq: "asc" },
});
let worst = 0;
for (const row of deliveries) {
  for (const client of clients) {
    if (client === first && row.seq > cursor) continue;
    const time = client.received.get(row.seq);
    assert.ok(time);
    worst = Math.max(worst, time - row.createdAt.getTime());
  }
  if (row.seq > cursor) assert.ok(resumed.received.has(row.seq));
}
assert.ok(resumed.received.size >= 3);
assert.ok(worst < 1000, "Delivery exceeded 1 second: " + worst);
process.stdout.write(
  JSON.stringify({
    clients: 50,
    hubs: 2,
    balls: deliveries.length,
    worstMs: worst,
    resumed: resumed.received.size,
  }) + "\n",
);
for (const client of [...clients, resumed]) client.socket.close();
server.close();
await once(server, "close");
await db().$disconnect();
process.exit(0);
