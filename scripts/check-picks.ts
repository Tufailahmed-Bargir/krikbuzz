import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { opening, simulate } from "@/features/match/scoring";
import { settle } from "@/features/picks/service";
import { db } from "@/lib/db";

export async function checkPicks(base: string, token: string) {
  const id = "test-" + randomUUID();
  const url = base + "/api/matches/" + id;
  const state = opening();
  await db().match.create({ data: { id, state } });
  try {
    const pick = () =>
      fetch(url + "/predictions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({ innings: 1, over: 1, bucket: "0-5" }),
      });
    const attempts = await Promise.all([pick(), pick()]);
    assert.deepEqual(attempts.map((r) => r.status).sort(), [201, 409]);
    const event = {
      ...simulate(state, 1, new Date()).event,
      matchId: id,
      inningsEnded: true,
      runs: 4,
    };
    await db().$transaction(async (tx) => {
      await tx.ball.create({
        data: {
          matchId: id,
          seq: 1,
          scheduledAt: new Date(),
          cycle: 1,
          innings: 1,
          over: 1,
          runs: 4,
          legal: true,
          wicket: false,
          event,
        },
      });
      await tx.match.update({
        where: { id },
        data: { seq: 1, state: opening(1, 5) },
      });
      await settle(tx, event);
      await settle(tx, event);
    });
    assert.equal((await pick()).status, 409);
    const board = await (await fetch(url + "/leaderboard")).json();
    assert.equal(board.leaderboard[0].points, 10);
    assert.equal(board.leaderboard[0].rank, 1);
    await db().match.update({ where: { id }, data: { state: opening(2) } });
    const live = await (await fetch(url + "/leaderboard")).json();
    const prior = await (await fetch(url + "/leaderboard?previous=1")).json();
    assert.deepEqual(live.leaderboard, []);
    assert.deepEqual(prior, board);
  } finally {
    await db().prediction.deleteMany({ where: { matchId: id } });
    await db().ball.deleteMany({ where: { matchId: id } });
    await db().match.delete({ where: { id } });
  }
}
