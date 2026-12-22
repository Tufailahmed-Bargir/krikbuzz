"use client";

import { useOfflineScore } from "./offline";
import { useDeliveries } from "./use-deliveries";
import { situation, type Delivery } from "./scoring";

function look(b: Delivery): [style: string, label: string] {
  if (b.wicket)
    return ["rounded-full border-2 border-white bg-danger", "Wicket"];
  if (b.outcome === "Wd" || b.outcome === "Nb")
    return [
      "rounded-full border-2 border-dashed border-white/60 text-xs",
      b.outcome === "Wd" ? "Wide" : "No-ball",
    ];
  if (b.runs === 6) return ["rounded-xl bg-accent text-ink", "Six"];
  if (b.runs === 4) return ["rounded-xl bg-tint text-ink", "Four"];
  if (!b.runs) return ["rounded-full border border-white/45", "Dot ball"];
  return [
    "rounded-full bg-white/15",
    b.runs + (b.runs === 1 ? " run" : " runs"),
  ];
}

export function LiveScore({
  initial,
  sockets,
}: {
  initial: Delivery[];
  sockets: boolean;
}) {
  const { balls, status } = useDeliveries(initial, sockets);
  const current = balls[0];
  useOfflineScore(current);
  if (!current)
    return (
      <p role="status" className="text-white/75">
        {status}. Waiting for the first delivery.
      </p>
    );
  const { score, innings, cycle } = current;
  const [batting, bowling] =
    innings === 1 ? ["Mumbai", "Chennai"] : ["Chennai", "Mumbai"];
  const summary = situation(current);
  const delayed = status === "Offline" || status === "Updates delayed";
  const stats: [string, string | number][] = [];
  if (score.target) stats.push(["Target", score.target]);
  stats.push(["Run rate", current.runRate.toFixed(2)]);
  if (!current.inningsEnded)
    stats.push(
      ["Striker", "#" + score.striker],
      ["Partner", "#" + score.partner],
      ["Last bowler", "#" + current.bowler],
    );
  return (
    <section aria-label="Demo score">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-white/75">
        <span
          role="status"
          className={
            "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-semibold " +
            (delayed ? "bg-tint text-ink" : "bg-white/10 text-white")
          }
        >
          <span
            aria-hidden="true"
            className={
              "size-2 rounded-full " +
              (status === "Live"
                ? "bg-accent"
                : delayed
                  ? "bg-ink"
                  : "bg-white/50")
            }
          />
          {status}
        </span>
        <span>
          Match {cycle}, innings {innings}
        </span>
      </div>
      <h2 className="mt-8 text-2xl font-semibold tracking-tight sm:text-3xl">
        {batting}{" "}
        <span className="font-normal text-white/70">vs {bowling}</span>
      </h2>
      <div
        aria-live="polite"
        aria-atomic="true"
        className="mt-2 flex flex-wrap items-baseline gap-x-4"
      >
        <strong className="text-[5rem] leading-none font-semibold tracking-tighter sm:text-[7.5rem]">
          {score.total}/{score.wickets}
        </strong>
        <span className="text-lg text-white/75">{current.overs} overs</span>
      </div>
      {summary && (
        <p className="mt-4 text-xl font-semibold tracking-tight">{summary}</p>
      )}
      {delayed && (
        <p className="mt-2 text-sm text-white/75">
          Showing the last score received.
        </p>
      )}
      <dl className="mt-7 flex flex-wrap gap-x-8 gap-y-4">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-white/70">{label}</dt>
            <dd className="text-lg font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-8 mb-3 text-sm text-white/70">Latest deliveries</h3>
      <ol className="flex min-h-16 flex-wrap items-start gap-2">
        {balls
          .filter((b) => b.cycle === cycle && b.innings === innings)
          .reverse()
          .map((b) => {
            const [style, label] = look(b);
            return (
              <li key={b.seq} className="grid justify-items-center gap-1.5">
                <span
                  role="img"
                  aria-label={label}
                  className={
                    "grid size-10 place-items-center text-sm font-bold sm:size-11 " +
                    style
                  }
                >
                  {b.outcome}
                </span>
                {b === current && (
                  <span className="text-xs text-white/75">Latest</span>
                )}
              </li>
            );
          })}
      </ol>
    </section>
  );
}
