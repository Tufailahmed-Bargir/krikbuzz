import { db } from "@/lib/db";
import { scoreSchema } from "@/features/match/scoring";
import { problem } from "@/features/auth/identity";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: matchId } = await params;
  const match = await db().match.findUnique({ where: { id: matchId } });
  if (!match) return problem("Unknown match", 404);
  const current = scoreSchema.parse(match.state).cycle;
  const cycle =
    new URL(request.url).searchParams.get("previous") === "1"
      ? current - 1
      : current;
  const scores = await db().prediction.groupBy({
    by: ["userId"],
    where: { matchId, cycle },
    _sum: { points: true },
    _count: { points: true },
  });
  const users = await db().user.findMany({
    where: { id: { in: scores.map((row) => row.userId) } },
    select: { id: true, name: true },
  });
  const names = new Map(users.map((u) => [u.id, u.name]));
  const leaderboard = scores
    .map((s) => ({
      userId: s.userId,
      name: names.get(s.userId) ?? "Fan",
      points: s._sum.points ?? 0,
      settled: s._count.points,
    }))
    .sort((a, b) => b.points - a.points || a.userId.localeCompare(b.userId))
    .map((entry, i) => ({ ...entry, rank: i + 1 }));
  return Response.json(
    { cycle, leaderboard },
    { headers: { "Cache-Control": "no-store" } },
  );
}
