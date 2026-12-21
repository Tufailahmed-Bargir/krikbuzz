import { db } from "@/lib/db";
import { identity, requireUser, problem } from "@/features/auth/identity";
import { available } from "@/features/picks/service";
import { pick } from "@/features/picks/rules";
type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const { id: matchId } = await params;
  const user = await identity(request);
  const live = await available(db(), matchId);
  if (!live) return problem("Unknown match", 404);
  const picks = user
    ? await db().prediction.findMany({
        where: { userId: user.id, matchId, cycle: live.cycle },
        orderBy: { id: "desc" },
        select: {
          innings: true,
          over: true,
          bucket: true,
          runs: true,
          points: true,
        },
      })
    : [];
  return Response.json(
    {
      ...live,
      picks,
      viewerId: user?.id ?? null,
      canPlay: user?.role === "fan",
    },
    { headers: { "Cache-Control": "private,no-store" } },
  );
}

export async function POST(request: Request, { params }: Context) {
  const user = await requireUser(request, "fan");
  if (user instanceof Response) return user;
  const { id: matchId } = await params;
  const result = pick.safeParse(await request.json().catch(() => null));
  if (!result.success) return problem("Invalid innings, over or bucket.", 400);
  const { innings, over, bucket, cycle } = result.data;
  return db().$transaction(async (tx) => {
    const live = await available(tx, matchId);
    if (!live) return problem("Unknown match", 404);
    const target = live.target;
    if (
      !target ||
      target.innings !== innings ||
      target.over !== over ||
      (cycle !== undefined && target.cycle !== cycle)
    )
      return problem("That over is not open.", 409);
    // Lock the same revision that the simulator advances, through insert and commit.
    const claim = await tx.match.updateMany({
      where: { id: matchId, seq: live.seq },
      data: { seq: live.seq },
    });
    if (!claim.count) return problem("The score changed. Try again.", 409);
    const data = { matchId, userId: user.id, ...target, bucket };
    const added = await tx.prediction.createMany({
      data: [data],
      skipDuplicates: true,
    });
    if (!added.count) return problem("You already picked this over.", 409);
    return Response.json({ prediction: data }, { status: 201 });
  });
}
