import { summary } from "@/features/ai/summary";
import { db } from "@/lib/db";
import { problem } from "@/features/auth/identity";
import { deliverySchema } from "@/features/match/scoring";
import { lines } from "@/features/ai/commentary";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: matchId } = await params;
  if (matchId !== "demo") return problem("Unknown match", 404);
  const rows = await db().ball.findMany({
    where: { matchId },
    take: 12,
    orderBy: { seq: "desc" },
    select: { seq: true, event: true, commentary: true },
  });
  const deliveries = rows.map((row) => {
    const b = deliverySchema.parse(row.event);
    return {
      seq: b.seq,
      overs: b.overs,
      innings: b.innings,
      cycle: b.cycle,
      outcome: b.outcome,
      text: row.commentary ?? lines(b)[0],
      ai: !!row.commentary,
    };
  });
  const completed = await db().ball.findFirst({
    where: { matchId, inningsEnded: true, summaryText: { not: null } },
    orderBy: { seq: "desc" },
    select: { cycle: true, summaryText: true },
  });
  const report = completed?.summaryText
    ? {
        cycle: completed.cycle,
        ...summary.parse(JSON.parse(completed.summaryText)),
      }
    : null;
  return Response.json({ deliveries, report });
}
