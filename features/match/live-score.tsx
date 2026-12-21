"use client";

import { useOfflineScore } from "./offline";
import { useDeliveries } from "./use-deliveries";
import type { Delivery } from "./scoring";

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
    return <p role="status">{status} · Waiting for the first delivery.</p>;
  const { score, innings, cycle } = current;
  const team = innings === 1 ? "Mumbai" : "Chennai";
  return (
    <section
      aria-label="Demo score"
      className="rounded-3xl border border-white/10 bg-[#102628] p-6 sm:p-9"
    >
      <div className="flex flex-wrap justify-between gap-2 text-sm text-slate-300">
        <span>
          Match {cycle} · Innings {innings}
        </span>
        <span
          role="status"
          className={status === "Live" ? "text-lime-300" : "text-amber-200"}
        >
          {status}
        </span>
      </div>
      <h2 className="mt-8 text-xl font-bold">
        {team}{" "}
        <span className="font-normal text-slate-300">
          vs {innings === 1 ? "Chennai" : "Mumbai"}
        </span>
      </h2>
      <div
        aria-live="polite"
        aria-atomic="true"
        className="my-3 flex flex-wrap items-baseline gap-4"
      >
        <strong className="text-6xl tracking-tight sm:text-7xl">
          {score.total}/{score.wickets}
        </strong>
        <span>{current.overs} overs</span>
      </div>
      <p className="text-sm text-slate-300">
        Run rate {current.runRate.toFixed(2)}{" "}
        {score.target && " · Target " + score.target}
        {current.inningsEnded && " · Innings complete"}
      </p>
      {!current.inningsEnded && (
        <div className="mt-5 flex flex-wrap gap-4 text-sm text-teal-100">
          <span>Striker #{score.striker}</span>
          <span>Partner #{score.partner}</span>
          <span>Last bowler #{current.bowler}</span>
        </div>
      )}
      <div className="mt-8 border-t border-white/10 pt-6">
        <h3 className="mb-4 text-sm font-semibold">Latest deliveries</h3>
        <ol className="flex flex-wrap gap-2">
          {balls
            .filter((b) => b.cycle === cycle && b.innings === innings)
            .reverse()
            .map((b) => (
              <li
                key={b.seq}
                className={
                  "grid size-9 place-items-center rounded-full text-sm font-bold " +
                  (b.wicket
                    ? "bg-rose-300 text-black"
                    : b.runs >= 4
                      ? "bg-lime-300 text-black"
                      : "bg-white/10")
                }
              >
                {b.outcome}
              </li>
            ))}
        </ol>
        <p className="mt-4 text-xs text-slate-300">Delivery #{current.seq}</p>
      </div>
    </section>
  );
}
