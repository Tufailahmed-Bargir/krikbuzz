"use client";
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
  const { data, isError, refetch } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: () => api<Board>("leaderboard"),
    refetchInterval: 5000,
  });
  return (
    <section className="panel">
      <h2>
        <Trophy size={20} />
        Leaderboard{" "}
        {data && (
          <small className="ml-auto font-normal text-slate-300">
            Match {data.cycle}
          </small>
        )}
      </h2>
      {isError ? (
        <button onClick={() => void refetch()}>Retry standings</button>
      ) : !data ? (
        <div className="skeleton" />
      ) : !data.leaderboard.length ? (
        <p>Make the first prediction to join the board.</p>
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
