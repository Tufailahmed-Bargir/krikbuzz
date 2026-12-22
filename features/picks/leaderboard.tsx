"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
type Board = {
  cycle: number;
  leaderboard: {
    rank: number;
    name: string;
    userId: string;
    points: number;
    settled: number;
  }[];
};
export function Leaderboard({ userId }: { userId?: string }) {
  const [previous, setPrevious] = useState(false);
  const { data, isError, refetch } = useQuery({
    queryKey: ["leaderboard", previous],
    queryFn: () =>
      api<Board>(previous ? "leaderboard?previous=1" : "leaderboard"),
    refetchInterval: 5000,
  });
  return (
    <section id="standings" className="card scroll-mt-6">
      <h2 className="flex items-baseline justify-between gap-2">
        Leaderboard{" "}
        {data && data.cycle > 0 && (
          <small className="text-sm font-normal tracking-normal text-muted">
            Match {data.cycle}
          </small>
        )}
      </h2>
      <div className="flex gap-1 rounded-full bg-canvas p-1 text-sm">
        {["Live match", "Previous match"].map((label, index) => (
          <button
            type="button"
            key={label}
            className="flex-1 min-h-10 rounded-full px-2 text-muted transition-colors aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:text-ink aria-pressed:shadow-sm"
            aria-pressed={previous === (index === 1)}
            onClick={() => setPrevious(index === 1)}
          >
            {label}
          </button>
        ))}
      </div>
      {isError ? (
        <>
          <p className="text-muted">Standings did not load.</p>
          <Button variant="outline" onClick={() => void refetch()}>
            Retry standings
          </Button>
        </>
      ) : !data ? (
        <div className="skeleton" />
      ) : !data.leaderboard.length ? (
        <p className="text-muted">
          {previous
            ? "No predictions in the previous match."
            : "Make the first prediction to join the board."}
        </p>
      ) : (
        <ol className="max-h-80 overflow-auto" aria-live="polite">
          {data.leaderboard.map((row) => (
            <li
              key={row.userId}
              className={
                "flex min-h-13 items-center gap-3 rounded-xl px-3 " +
                (row.userId === userId ? "bg-tint" : "")
              }
            >
              <span className="w-6 shrink-0 text-muted">{row.rank}</span>
              <span className="truncate">{row.name}</span>
              {row.userId === userId && (
                <strong className="rounded-full bg-white px-2 py-0.5 text-xs text-accent-deep">
                  You
                </strong>
              )}
              <span className="ml-auto whitespace-nowrap font-semibold">
                {row.points} pts
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
