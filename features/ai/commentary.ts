import { db } from "@/lib/db";
import { deliverySchema, type Delivery } from "@/features/match/scoring";
import { configured, infer } from "./model";
import { z } from "zod";

export function lines(b: Delivery) {
  if (b.wicket)
    return [
      "Out! Another wicket falls.",
      "The bowler strikes. That’s a wicket.",
      "A breakthrough for the bowling side.",
    ];
  if (b.outcome === "Wd")
    return [
      "Wide. An extra run.",
      "Wide ball. Another delivery to come.",
      "A wide adds one to the total.",
    ];
  if (b.outcome === "Nb")
    return [
      "No-ball. A free hit follows.",
      "No-ball, one extra.",
      "An extra for the no-ball.",
    ];
  if (!b.runs)
    return [
      "Dot ball. No change to the score.",
      "No run off this delivery.",
      "The bowler keeps it scoreless.",
    ];
  if (b.runs === 6)
    return [
      "Six! Over the rope.",
      "A maximum for the batter!",
      "Six runs in a single stroke.",
    ];
  if (b.runs === 4)
    return [
      "Four! A boundary.",
      "That’s four more runs.",
      "A boundary adds four.",
    ];
  return [
    b.runs + " added to the total.",
    b.runs + " off this ball.",
    "The score moves on by " + b.runs + ".",
  ];
}

// The model chooses among factual lines. Only validated choices reach the page.
export async function generate(b: Delivery) {
  const options = lines(b);
  const { choice } = await infer(
    'Choose the strongest commentary line for this cricket delivery. Return JSON {"choice":0} with option index 0, 1 or 2.',
    { event: b, options },
    z.object({ choice: z.coerce.number().int().min(0).max(2) }),
  );
  return options[choice];
}

export async function processCommentary() {
  if (!configured()) return;
  const now = new Date();
  const row = await db().ball.findFirst({
    where: { matchId: "demo", commentary: null, retryAt: { lte: now } },
    orderBy: { seq: "desc" },
  });
  if (!row) return;
  const key = { matchId: row.matchId, seq: row.seq };
  const claim = await db().ball.updateMany({
    where: { ...key, commentary: null, retryAt: { lte: now } },
    data: { retryAt: new Date(Date.now() + 30000) },
  });
  if (!claim.count) return;
  const commentary = await generate(deliverySchema.parse(row.event));
  await db().ball.update({ where: { matchId_seq: key }, data: { commentary } });
}
