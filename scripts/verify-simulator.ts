import assert from "node:assert/strict";
import { db } from "@/lib/db";
import { runSimulator } from "@/features/match/simulator";

if (!process.env.DATABASE_URL?.includes("@127.0.0.1:"))
  throw new Error("Local test database only");
const start = await db().match.findUnique({ where: { id: "demo" } });
await Promise.all([runSimulator(10500), runSimulator(10500)]);
const balls = await db().ball.findMany({
  where: { matchId: "demo", seq: { gt: start?.seq ?? 0 } },
  orderBy: { seq: "asc" },
});
assert.ok(balls.length >= 5);
for (const [i, ball] of balls.entries()) {
  assert.equal(ball.seq, (start?.seq ?? 0) + i + 1);
  assert.ok(ball.publishedAt);
  if (i)
    assert.ok(
      ball.createdAt.getTime() - balls[i - 1].createdAt.getTime() <= 3000,
    );
}
process.stdout.write(
  "Contiguous deliveries from two overlapping runs: " + balls.length + "\n",
);
await db().$disconnect();
process.exit(0);
