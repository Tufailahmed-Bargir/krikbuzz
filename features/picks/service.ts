import type { Prisma } from "@/generated/prisma/client";
import { scoreSchema, type Delivery } from "@/features/match/scoring";
import { windowFor, points, buckets } from "./rules";

export async function available(tx: Prisma.TransactionClient, id: string) {
  const match = await tx.match.findUnique({
    where: { id },
    include: {
      balls: {
        orderBy: { seq: "desc" },
        take: 1,
        select: { cycle: true, innings: true, over: true },
      },
    },
  });
  if (!match) return null;
  const state = scoreSchema.parse(match.state);
  return {
    seq: match.seq,
    cycle: state.cycle,
    target: windowFor(state, match.balls[0] ?? null),
  };
}

export async function settle(tx: Prisma.TransactionClient, ball: Delivery) {
  if (!ball.inningsEnded && (!ball.legal || ball.score.legalBalls % 6 !== 0))
    return;
  const { matchId, cycle, innings, over } = ball;
  const where = { matchId, cycle, innings, over };
  const total = await tx.ball.aggregate({ where, _sum: { runs: true } });
  const runs = total._sum.runs ?? 0;
  for (const bucket of buckets) {
    await tx.prediction.updateMany({
      where: { ...where, bucket, points: null },
      data: { runs, points: points(bucket, runs) },
    });
  }
}
