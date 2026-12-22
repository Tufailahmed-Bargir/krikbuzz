import { z } from "zod";

export const scoreSchema = z.object({
  cycle: z.int().positive(),
  innings: z.union([z.literal(1), z.literal(2)]),
  total: z.int().nonnegative(),
  wickets: z.int().nonnegative(),
  legalBalls: z.int().nonnegative(),
  striker: z.int(),
  partner: z.int(),
  target: z.int().nullable(),
  freeHit: z.boolean(),
});
export type Score = z.infer<typeof scoreSchema>;
export function opening(cycle = 1, target: number | null = null): Score {
  return {
    cycle,
    innings: target === null ? 1 : 2,
    total: 0,
    wickets: 0,
    legalBalls: 0,
    striker: 1,
    partner: 2,
    target,
    freeHit: false,
  };
}

export const deliverySchema = z.object({
  type: z.literal("ball"),
  matchId: z.string(),
  seq: z.int().positive(),
  scheduledAt: z.string(),
  cycle: z.int(),
  innings: z.int(),
  over: z.int(),
  batter: z.int(),
  bowler: z.int(),
  runs: z.int(),
  legal: z.boolean(),
  wicket: z.boolean(),
  outcome: z.string(),
  score: scoreSchema,
  overs: z.string(),
  runRate: z.number(),
  inningsEnded: z.boolean(),
});
export type Delivery = z.infer<typeof deliverySchema>;

const count = (n: number, unit: string) =>
  n + " " + unit + (n === 1 ? "" : "s");

export function situation({ score, inningsEnded }: Delivery) {
  const { target, total, wickets, legalBalls } = score;
  if (target === null)
    return inningsEnded
      ? "Innings complete. Chennai need " + (total + 1) + " to win"
      : null;
  if (!inningsEnded)
    return (
      "Need " + (target - total) + " from " + count(30 - legalBalls, "ball")
    );
  if (total >= target) return "Chennai won by " + count(10 - wickets, "wicket");
  return total === target - 1
    ? "Match tied"
    : "Mumbai won by " + count(target - 1 - total, "run");
}

const outcomes = [
  "0",
  "0",
  "0",
  "1",
  "1",
  "1",
  "1",
  "2",
  "2",
  "3",
  "4",
  "4",
  "6",
  "W",
  "Wd",
  "Nb",
] as const;
export type Outcome = (typeof outcomes)[number];

export function advance(before: Score, result: Outcome) {
  const score = { ...before };
  const legal = result !== "Wd" && result !== "Nb";
  const wicket = result === "W" && !before.freeHit;
  const runs = !legal ? 1 : result === "W" ? 0 : Number(result);
  score.total += runs;
  if (legal) score.legalBalls++;
  score.freeHit = result === "Nb" || (!legal && before.freeHit);
  if (wicket) {
    score.wickets++;
    score.striker = Math.min(11, score.wickets + 2);
  }
  if (legal && (runs % 2 === 1) !== (score.legalBalls % 6 === 0)) {
    [score.striker, score.partner] = [score.partner, score.striker];
  }
  const inningsEnded =
    score.legalBalls === 30 ||
    score.wickets === 10 ||
    (score.target !== null && score.total >= score.target);
  const next = inningsEnded
    ? score.innings === 1
      ? opening(score.cycle, score.total + 1)
      : opening(score.cycle + 1)
    : score;
  return {
    score,
    next,
    inningsEnded,
    legal,
    wicket,
    runs,
    outcome: result === "W" && !wicket ? "0" : result,
  };
}

export function simulate(before: Score, seq: number, scheduledAt: Date) {
  // Mix the permanent sequence so retries always produce the same delivery.
  let seed = Math.imul(seq ^ (seq >>> 16), 0x45d9f3b);
  seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
  const { next, ...play } = advance(
    before,
    outcomes[((seed ^ (seed >>> 16)) >>> 0) % outcomes.length],
  );
  const balls = play.score.legalBalls;
  const over = Math.floor(before.legalBalls / 6) + 1;
  const event: Delivery = {
    type: "ball",
    matchId: "demo",
    seq,
    scheduledAt: scheduledAt.toISOString(),
    cycle: before.cycle,
    innings: before.innings,
    over,
    batter: before.striker,
    bowler: over + 5,
    ...play,
    overs: Math.floor(balls / 6) + "." + (balls % 6),
    runRate: balls ? Number(((play.score.total * 6) / balls).toFixed(2)) : 0,
  };
  return { next, event };
}
