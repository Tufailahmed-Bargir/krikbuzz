import { Toggle } from "@/features/alerts/toggle";
import { Feed } from "@/features/ai/feed";
import { Ask } from "@/features/ai/ask";
import { Chat } from "@/features/chat/panel";
import { Leaderboard } from "@/features/picks/leaderboard";
import { Picks } from "@/features/picks/panel";
import { auth } from "@/auth";
import { Account } from "@/features/auth/account";
import { db } from "@/lib/db";
import { deliverySchema } from "@/features/match/scoring";
import { LiveScore } from "@/features/match/live-score";
export const dynamic = "force-dynamic";

async function snapshot() {
  try {
    const rows = await db().ball.findMany({
      where: { matchId: "demo" },
      orderBy: { seq: "desc" },
      take: 6,
      select: { event: true },
    });
    return rows.map((row) => deliverySchema.parse(row.event));
  } catch {
    console.error("Unable to read the demo scoreboard");
    return null;
  }
}
export default async function Home() {
  const [initial, session] = await Promise.all([snapshot(), auth()]);
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 sm:py-20">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tight">
          Krikbuzz <span className="text-lime-300">Live</span>
        </h1>
        <Account name={session?.user?.name} />
      </header>
      {initial ? (
        <LiveScore initial={initial} />
      ) : (
        <p role="alert">
          Scoreboard unavailable. Check the database connection and reload.
        </p>
      )}
      {session?.user && <Toggle />}
      <Picks />
      <Leaderboard userId={session?.user?.id} />
      <Feed />
      <Ask />
      <Chat signedIn={!!session?.user} />
    </main>
  );
}
