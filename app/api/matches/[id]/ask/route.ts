import { z } from "zod";
import { db } from "@/lib/db";
import { infer, configured } from "@/features/ai/model";
import { answer, classify, intents, refusal } from "@/features/ai/stats";
import { deliverySchema } from "@/features/match/scoring";
import { problem } from "@/features/auth/identity";
import { withinLimit } from "@/lib/rate";
import { digest } from "@/features/auth/accounts";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: matchId } = await params;
  const parsed = z
    .strictObject({ question: z.string().trim().min(1).max(240) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return problem("Enter a match question.", 400);
  if (matchId !== "demo") return problem("Unknown match", 404);
  const { question } = parsed.data;
  const intent = classify(question);
  if (intent === "unknown") return Response.json({ answer: refusal });
  const key = digest(request.headers.get("x-real-ip") ?? "local");
  try {
    if (!(await withinLimit("ask:" + key, 20, 60000)))
      return problem("Try again in a minute.", 429);
  } catch {
    return problem("Questions are temporarily unavailable.", 503);
  }
  let verified = false;
  if (configured()) {
    try {
      const result = await infer(
        'Classify a cricket question. Use unknown for hypothetical or player-specific questions. Return {"intent":"score"} using one of ' +
          intents.join(", "),
        { question },
        z.object({ intent: z.enum(intents) }),
      );
      if (result.intent === "unknown")
        return Response.json({ answer: refusal });
      verified = result.intent === intent;
    } catch {
      verified = false;
    }
  }
  const latest = await db().ball.findFirst({
    where: { matchId },
    orderBy: { seq: "desc" },
  });
  if (!latest) return Response.json({ answer: refusal });
  const rows = await db().ball.findMany({
    where: { matchId, cycle: latest.cycle, seq: { lte: latest.seq } },
    orderBy: { seq: "asc" },
    select: { event: true },
  });
  return Response.json({
    answer: answer(
      intent,
      rows.map((b) => deliverySchema.parse(b.event)),
    ),
    seq: latest.seq,
    source: verified ? "model-assisted" : "scorebook",
  });
}
