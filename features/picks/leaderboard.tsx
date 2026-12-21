"use client";
import { useState } from "react";
import { Trophy } from "lucide-react";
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
    <section className="panel">
      <h2>
        <Trophy size={20} />
        Leaderboard{" "}
        {data && data.cycle > 0 && (
          <small className="ml-auto font-normal text-slate-300">
            Match {data.cycle}
          </small>
        )}
      </h2>
      <div className="flex gap-1 rounded-xl bg-black/20 p-1 text-sm">
        {["Live match", "Previous match"].map((label, index) => (
          <button
            type="button"
            key={label}
            className="flex-1 rounded-lg px-2 py-2 aria-pressed:bg-white/15"
            aria-pressed={previous === (index === 1)}
            onClick={() => setPrevious(index === 1)}
          >
            {label}
          </button>
        ))}
      </div>
      {isError ? (
        <button onClick={() => void refetch()}>Retry standings</button>
      ) : !data ? (
        <div className="skeleton" />
      ) : !data.leaderboard.length ? (
        <p>
          {previous
            ? "No predictions in the previous match."
            : "Make the first prediction to join the board."}
        </p>
      ) : (
        <ol
          className="max-h-72 divide-y divide-white/10 overflow-auto"
          aria-live="polite"
        >
          {data.leaderboard.map((row) => (
            <li key={row.userId} className="flex items-center gap-3 py-3">
              <span className="w-6 text-slate-300">{row.rank}</span>
              <span className="truncate">{row.name}</span>
              {row.userId === userId && (
                <strong className="text-lime-300">You</strong>
              )}
              <span className="ml-auto whitespace-nowrap font-bold">
                {row.points} pts
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
