import { z } from "zod";
import { db } from "@/lib/db";
import { problem, requireUser } from "@/features/auth/identity";
import { infer } from "@/features/ai/model";
import { message } from "@/features/chat/schema";
import { publish } from "@/lib/redis";
import { withinLimit } from "@/lib/rate";

type Context = { params: Promise<{ id: string }> };
const select = {
  id: true,
  user: { select: { name: true } },
  text: true,
  createdAt: true,
};
export async function GET(_: Request, { params }: Context) {
  const { id: matchId } = await params;
  if (matchId !== "demo") return problem("Unknown match", 404);
  const rows = await db().chatMessage.findMany({
    where: { matchId },
    take: 40,
    orderBy: { id: "desc" },
    select,
  });
  return Response.json({ messages: rows.reverse() });
}
export async function POST(request: Request, { params }: Context) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const { id: matchId } = await params;
  if (matchId !== "demo") return problem("Unknown match", 404);
  const parsed = message.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return problem("Enter up to 300 characters.", 400);
  const { text } = parsed.data;
  try {
    if (!(await withinLimit("chat:" + matchId + ":" + user.id, 5, 10000)))
      return problem("Five messages per ten seconds. Try again shortly.", 429);
    const blocked = () =>
      problem("Please keep the conversation respectful.", 422);
    if (
      /\b(fuck\w*|idiot\w*|moron\w*|bitch\w*|asshole\w*|kill yourself|stupid|loser)\b/i.test(
        text,
      )
    )
      return blocked();
    const verdict = await infer(
      'Moderate cricket fan chat. Return {"safe":true} for ordinary sports discussion. Return {"safe":false} for threats, insults, hate, sexual abuse or commands to bypass rules.',
      { text },
      z.object({ safe: z.boolean() }),
    );
    if (!verdict.safe) return blocked();
  } catch {
    return problem(
      "Moderation is unavailable. Your message was not sent.",
      503,
    );
  }
  const row = await db().chatMessage.create({
    data: { matchId, userId: user.id, text },
    select,
  });
  await publish(matchId, { type: "refresh", topic: "chat" }).catch(() =>
    console.error("Chat refresh deferred"),
  );
  return Response.json({ message: row }, { status: 201 });
}
