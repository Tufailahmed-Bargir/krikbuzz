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

const sections = [
  ["score", "Score"],
  ["predict", "Predict"],
  ["feed", "Feed"],
  ["standings", "Rankings"],
  ["chat", "Chat"],
  ["ask", "Ask"],
];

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
    <div className="mx-auto max-w-6xl px-3 sm:px-6">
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
      <header className="flex flex-wrap items-center justify-between gap-x-6 py-4">
        <h1 className="px-2 text-xl font-bold tracking-tight">Krikbuzz Live</h1>
        <nav
          aria-label="Match centre"
          className="order-last flex w-full justify-between text-sm text-muted md:order-none md:w-auto md:gap-4"
        >
          {sections.map(([id, label]) => (
            <a
              key={id}
              href={"#" + id}
              className="px-2 py-3 transition-colors hover:text-ink"
            >
              {label}
            </a>
          ))}
        </nav>
        <Account name={user?.name} />
      </header>
      <main className="grid gap-4 sm:gap-6">
        <div className="ember grid items-center gap-10 rounded-4xl p-3 text-white lg:grid-cols-[1.25fr_1fr] lg:p-10">
          <div id="score" className="min-w-0 scroll-mt-6 px-3 pt-5 lg:p-0">
            {initial ? (
              <LiveScore
                initial={initial}
                sockets={
                  process.env.VERCEL === "1" ||
                  process.env.ENABLE_WEBSOCKETS === "true"
                }
              />
            ) : (
              <p role="alert" className="max-w-sm text-lg text-balance">
                Scoreboard unavailable. Reload the page to try again.
              </p>
            )}
            {user && <Toggle />}
          </div>
          <Picks userId={user?.id} />
        </div>
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1.25fr_1fr]">
          <Feed />
          <Leaderboard userId={user?.id} />
          <Chat signedIn={!!user} />
          <Ask />
        </div>
      </main>
      <footer className="px-2 py-10 text-sm text-muted">
        This is a simulated match with five overs per side.
      </footer>
    </div>
  );
}
