import "dotenv/config";
import { verifyAccounts } from "./check-accounts";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { deliverySchema } from "@/features/match/scoring";

const base = "http://127.0.0.1:38127";
if (
  !process.env.DATABASE_URL?.includes("@127.0.0.1:") ||
  !process.env.CRON_SECRET
)
  throw new Error("Local test config required");
const server = spawn(
  "node",
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "38127",
  ],
  { stdio: "inherit", env: { ...process.env, AUTH_TRUST_HOST: "true" } },
);
try {
  for (let n = 0; n < 40; n++) {
    if (server.exitCode !== null) throw new Error("Server exited");
    try {
      if ((await fetch(base + "/api/health")).ok) break;
    } catch {
      await sleep(250);
    }
  }
  assert.deepEqual(await (await fetch(base + "/api/health")).json(), {
    status: "ok",
  });
  assert.equal((await fetch(base + "/api/internal/simulator")).status, 401);
  assert.equal(
    (await fetch(base + "/api/matches/demo/balls?since=-1")).status,
    400,
  );
  assert.equal((await fetch(base + "/api/matches/unknown/balls")).status, 404);
  assert.equal((await fetch(base + "/ws?matchId=demo&since=0")).status, 426);
  await verifyAccounts(base);
  const matches = async () =>
    (await (await fetch(base + "/api/matches")).json()).matches as {
      id: string;
      seq: number;
    }[];
  const cursor = (await matches()).find((m) => m.id === "demo")?.seq ?? 0;
  const controller = new AbortController();
  const running = fetch(base + "/api/internal/simulator", {
    headers: { Authorization: "Bearer " + process.env.CRON_SECRET },
    signal: controller.signal,
  }).catch((err: Error) => {
    if (err.name !== "AbortError") throw err;
  });
  await sleep(12000);
  const after = (await matches()).find((m) => m.id === "demo");
  assert.ok(after && after.seq >= cursor + 5);
  const { balls } = await (
    await fetch(base + "/api/matches/demo/balls?since=" + cursor)
  ).json();
  assert.ok(balls.length >= after.seq - cursor);
  for (const [i, item] of balls.entries())
    assert.equal(deliverySchema.parse(item).seq, cursor + i + 1);
  assert.ok((await (await fetch(base)).text()).includes("Delivery #"));
  const answer = await (
    await fetch(base + "/api/matches/demo/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "Who is the top scorer?" }),
    })
  ).json();
  assert.match(answer.answer, /runs in this match/);
  const feed = await (
    await fetch(base + "/api/matches/demo/commentary")
  ).json();
  assert.ok(feed.deliveries.length);
  if (process.env.LLM_URL)
    assert.ok(
      feed.deliveries.some((row: { ai: boolean }) => row.ai),
      "Missing AI commentary",
    );
  assert.equal((await fetch(base + "/manifest.webmanifest")).status, 200);
  assert.equal((await fetch(base + "/sw.js")).status, 200);
  assert.equal((await fetch(base + "/icons/192")).status, 200);
  controller.abort();
  await running;
  process.stdout.write(
    "Production HTTP smoke passed, delivery count " + balls.length + "\n",
  );
} finally {
  if (server.exitCode === null) {
    server.kill();
    await once(server, "exit");
  }
}
