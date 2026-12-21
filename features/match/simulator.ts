import { setTimeout as sleep } from "node:timers/promises";
import { notifyWickets } from "@/features/alerts/push";
import { processSummary } from "@/features/ai/summary";
import { processCommentary } from "@/features/ai/commentary";
import { settle } from "@/features/picks/service";
import { db } from "@/lib/db";
import { opening, scoreSchema, simulate } from "./scoring";
import { publish } from "@/lib/redis";

const id = "demo";
const interval = 2000;

export async function tick() {
  const prisma = db();
  const match = await prisma.match.findUnique({ where: { id } });
  if (!match) {
    await prisma.match.createMany({
      data: [{ id, state: opening() }],
      skipDuplicates: true,
    });
    return 0;
  }
  // Prisma does not expose the database clock through model queries.
  const [clock] = await prisma.$queryRaw<
    { now: Date }[]
  >`SELECT clock_timestamp() AS now`;
  const due = match.epoch.getTime() + match.seq * interval;
  const delay = due - clock.now.getTime();
  if (delay > 0) return delay;
  const seq = match.seq + 1;
  const scheduledAt = new Date(due);
  const { event, next } = simulate(
    scoreSchema.parse(match.state),
    seq,
    scheduledAt,
  );
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.match.updateMany({
      where: { id, seq: match.seq },
      data: { seq, state: next },
    });
    if (!claimed.count) return;
    const { cycle, innings, over, runs, wicket, legal } = event;
    await tx.ball.create({
      data: {
        matchId: id,
        seq,
        scheduledAt,
        cycle,
        innings,
        over,
        runs,
        wicket,
        legal,
        event,
        inningsEnded: event.inningsEnded,
      },
    });
    await settle(tx, event);
  });
  return 0;
}

// The delivery row doubles as an outbox. Retries may repeat the same sequence.
export async function flush() {
  const pending = await db().ball.findMany({
    where: { matchId: id, publishedAt: null },
    orderBy: { seq: "asc" },
    take: 64,
    select: { event: true, seq: true },
  });
  for (const row of pending) {
    await publish(id, row.event);
    await db().ball.update({
      where: { matchId_seq: { matchId: id, seq: row.seq } },
      data: { publishedAt: new Date() },
    });
  }
}

export async function runSimulator(duration = 190000) {
  const until = performance.now() + duration;
  let inFlight: Promise<void> | undefined;
  let succeeded = false;
  let pushJob: Promise<void> | undefined;
  let summaryJob: Promise<void> | undefined;
  const jobs = new Set<Promise<void>>();
  while (performance.now() < until) {
    try {
      const delay = await tick();
      succeeded = true;
      if (!pushJob && delay > 0)
        pushJob = notifyWickets()
          .catch(() => console.error("Wicket alerts unavailable"))
          .finally(() => {
            pushJob = undefined;
          });
      if (!summaryJob && delay > 0)
        summaryJob = processSummary()
          .catch(() => console.error("Highlights queued for retry"))
          .finally(() => {
            summaryJob = undefined;
          });
      if (jobs.size < 3) {
        const job = processCommentary()
          .catch(() => console.error("Commentary queued for retry"))
          .finally(() => jobs.delete(job));
        jobs.add(job);
      }
      if (!inFlight)
        inFlight = flush()
          .catch(() => console.error("Ball publication deferred"))
          .finally(() => {
            inFlight = undefined;
          });
      if (delay > 0)
        await sleep(Math.min(delay, interval, until - performance.now()));
    } catch {
      console.error("Simulation tick failed, retrying");
      await sleep(350);
    }
  }
  await inFlight;
  await summaryJob;
  await pushJob;
  await Promise.all(jobs);
  if (!succeeded) throw new Error("No simulation tick succeeded");
}
