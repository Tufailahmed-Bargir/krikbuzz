import { site } from "@/lib/site";
import { Toggle } from "@/features/alerts/toggle";
import { Feed } from "@/features/ai/feed";
import { Ask } from "@/features/ai/ask";
import { Chat } from "@/features/chat/panel";
import { Leaderboard } from "@/features/picks/leaderboard";
import { Picks } from "@/features/picks/panel";
import { currentUser } from "@/features/auth/identity";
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
  const [initial, user] = await Promise.all([snapshot(), currentUser()]);
  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "Krikbuzz Live",
            applicationCategory: "SportsApplication",
            url: site.href,
            operatingSystem: "Web",
          }).replace(/</g, "\\u003c"),
        }}
      />
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tight">
          Krikbuzz <span className="text-lime-300">Live</span>
        </h1>
        <Account name={user?.name} />
      </header>
      <nav
        aria-label="Match centre"
        className="mb-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-lime-200"
      >
        <a href="#score">Score</a>
        <a href="#predict">Predict</a>
        <a href="#standings">Rankings</a>
        <a href="#feed">Feed</a>
        <a href="#ask">Ask</a>
        <a href="#chat">Chat</a>
      </nav>
      <div className="grid gap-x-6 lg:grid-cols-[1.2fr_1fr]">
        <div id="score" className="min-w-0">
          {initial ? (
            <LiveScore
              initial={initial}
              sockets={
                process.env.VERCEL === "1" ||
                process.env.ENABLE_WEBSOCKETS === "true"
              }
            />
          ) : (
            <p role="alert">
              Scoreboard unavailable. Check the database connection and reload.
            </p>
          )}
          {user && <Toggle />}
          <div id="predict">
            <Picks userId={user?.id} />
          </div>
          <div id="standings">
            <Leaderboard userId={user?.id} />
          </div>
        </div>
        <div className="min-w-0 lg:-mt-6">
          <div id="feed">
            <Feed />
          </div>
          <div id="ask">
            <Ask />
          </div>
          <div id="chat">
            <Chat signedIn={!!user} />
          </div>
        </div>
      </div>
      <footer className="mt-10 border-t border-white/10 pt-4 text-sm text-slate-300">
        Simulated match · Five overs per side
      </footer>
    </main>
  );
}
