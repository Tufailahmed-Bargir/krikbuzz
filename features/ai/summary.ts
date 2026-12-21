import { db } from "@/lib/db";
import { deliverySchema } from "@/features/match/scoring";
import { z } from "zod";
import { infer, configured } from "./model";

export const summary = z.object({
  headline: z.string(),
  highlights: z.array(z.string()).length(3),
});
export async function processSummary() {
  if (!configured()) return;
  const where = {
    matchId: "demo",
    inningsEnded: true,
    summaryText: null,
    summaryRetry: { lte: new Date() },
  };
  const row = await db().ball.findFirst({ where, orderBy: { seq: "desc" } });
  if (!row) return;
  const key = { matchId: row.matchId, seq: row.seq };
  const claimed = await db().ball.updateMany({
    where: { ...where, ...key },
    data: { summaryRetry: new Date(Date.now() + 30000) },
  });
  if (!claimed.count) return;
  const last = deliverySchema.parse(row.event);
  const rows = await db().ball.findMany({
    where: { matchId: row.matchId, cycle: row.cycle, innings: row.innings },
    orderBy: { seq: "asc" },
    select: { event: true },
  });
  const balls = rows.map((b) => deliverySchema.parse(b.event));
  const facts = [
    "Boundaries · " + balls.filter((b) => b.runs === 4 || b.runs === 6).length,
    "Dot balls · " + balls.filter((b) => b.legal && !b.runs).length,
    "Extras · " + balls.filter((b) => !b.legal).length,
    "Wickets · " + last.score.wickets,
    "Run rate · " + last.runRate.toFixed(2),
    "Sixes · " + balls.filter((b) => b.runs === 6).length,
  ];
  const pick = await infer(
    'Select the three most important highlight indexes. Return JSON {"highlights":[0,1,2]} with three different integers from 0 to 5.',
    facts,
    z.object({
      highlights: z
        .array(z.number().int().min(0).max(5))
        .max(12)
        .transform((v) => Array.from(new Set(v)).slice(0, 3))
        .refine((v) => v.length === 3),
    }),
  );
  const headline =
    (row.innings === 1 ? "Mumbai" : "Chennai") +
    " finished on " +
    last.score.total +
    "/" +
    last.score.wickets +
    " in " +
    last.overs +
    " overs.";
  await db().ball.update({
    where: { matchId_seq: key },
    data: {
      summaryText: JSON.stringify({
        headline,
        highlights: pick.highlights.map((i) => facts[i]),
      }),
    },
  });
}
