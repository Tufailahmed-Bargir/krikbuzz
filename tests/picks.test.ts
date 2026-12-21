import { test, expect } from "bun:test";
import { opening } from "@/features/match/scoring";
import { buckets, points, windowFor } from "@/features/picks/rules";
test("bucket boundaries and adjacency", () => {
  expect(
    buckets.map((b) => [0, 5, 6, 10, 11, 30].map((n) => points(b, n))),
  ).toEqual([
    [10, 10, 3, 3, 0, 0],
    [3, 3, 10, 10, 3, 3],
    [0, 0, 3, 3, 10, 10],
  ]);
});
test("illegal openers lock picks and the fifth over opens the chase", () => {
  const last = { cycle: 1, innings: 1, over: 1 };
  expect(windowFor(opening(), null)?.over).toBe(1);
  expect(windowFor(opening(), last)?.over).toBe(2);
  expect(
    windowFor({ ...opening(), legalBalls: 24 }, { ...last, over: 5 }),
  ).toEqual({ cycle: 1, innings: 2, over: 1 });
});
