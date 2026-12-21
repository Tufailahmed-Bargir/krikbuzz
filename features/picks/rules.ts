import { z } from "zod";
import type { Score } from "@/features/match/scoring";
export const buckets = ["0-5", "6-10", "11+"] as const;
export const pick = z.strictObject({
  innings: z.int().min(1).max(2),
  over: z.int().min(1).max(5),
  bucket: z.enum(buckets),
  cycle: z.int().positive().optional(),
});
export function points(bucket: string, runs: number) {
  const actual = runs <= 5 ? 0 : runs <= 10 ? 1 : 2;
  return [10, 3, 0][
    Math.abs(buckets.indexOf(bucket as (typeof buckets)[number]) - actual)
  ];
}

export function windowFor(
  state: Score,
  last: { cycle: number; innings: number; over: number } | null,
) {
  const { cycle, innings } = state;
  const current = Math.floor(state.legalBalls / 6) + 1;
  // A wide or no-ball starts the over even if the legal count hasn't changed.
  const started =
    last?.cycle === cycle && last.innings === innings && last.over === current;
  const over = current + Number(started);
  if (over <= 5) return { cycle, innings, over };
  return innings === 1 ? { cycle, innings: 2, over: 1 } : null;
}
