/// <reference types="bun" />
import { expect, test } from "bun:test";
import {
  opening,
  advance,
  simulate,
  deliverySchema,
} from "@/features/match/scoring";

test("extras, free hits, strike rotation and six legal balls", () => {
  let state = advance(opening(), "Nb").next;
  state = advance(state, "Wd").next;
  expect(state.legalBalls).toBe(0);
  state = advance(state, "W").next;
  expect(state.wickets).toBe(0);
  for (let i = 0; i < 4; i++) state = advance(state, "0").next;
  state = advance(state, "1").next;
  expect(state).toMatchObject({ striker: 1, legalBalls: 6, total: 3 });
});

test("all out sets the target and a chase loops into the next cycle", () => {
  const chase = advance({ ...opening(), wickets: 9, total: 3 }, "W").next;
  expect(chase.target).toBe(4);
  expect(advance(chase, "4").next).toEqual(opening(2));
});

test("retries are deterministic across innings and cycles", () => {
  let state = opening();
  for (let seq = 1; seq <= 500; seq++) {
    const slot = new Date(seq * 2000);
    const play = simulate(state, seq, slot);
    expect(play).toEqual(simulate(state, seq, slot));
    expect(deliverySchema.parse(play.event).seq).toBe(seq);
    state = play.next;
  }
  expect(state.cycle).toBeGreaterThan(5);
});
