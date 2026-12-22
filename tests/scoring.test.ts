/// <reference types="bun" />
import { expect, test } from "bun:test";
import {
  opening,
  advance,
  simulate,
  situation,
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

test("match situation covers the chase and every result", () => {
  const at = (score: object, inningsEnded = false) =>
    situation({
      ...simulate(opening(), 1, new Date(0)).event,
      inningsEnded,
      score: { ...opening(1, 48), ...score },
    });
  expect(at({ target: null })).toBeNull();
  expect(at({ target: null, total: 47 }, true)).toBe(
    "Innings complete. Chennai need 48 to win",
  );
  expect(at({ total: 31, legalBalls: 22 })).toBe("Need 17 from 8 balls");
  expect(at({ total: 47, legalBalls: 29 })).toBe("Need 1 from 1 ball");
  expect(at({ total: 49, wickets: 2 }, true)).toBe("Chennai won by 8 wickets");
  expect(at({ total: 48, wickets: 9 }, true)).toBe("Chennai won by 1 wicket");
  expect(at({ total: 47 }, true)).toBe("Match tied");
  expect(at({ total: 46 }, true)).toBe("Mumbai won by 1 run");
});
