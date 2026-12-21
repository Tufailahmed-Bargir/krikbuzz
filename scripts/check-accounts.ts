import { checkPicks } from "./check-picks";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";

export async function verifyAccounts(base: string) {
  const email = randomUUID() + "@example.com";
  const password = randomUUID();
  const account = { email, password, name: "Test fan" };
  const post = (path: string, body: unknown, token?: string) =>
    fetch(base + "/api/" + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(body),
    });
  const simulate = "matches/demo/simulate";
  try {
    assert.equal(
      (await post("auth/signup", { ...account, role: "admin" })).status,
      400,
    );
    const created = await post("auth/signup", account);
    assert.equal(created.status, 200);
    const { user, token } = await created.json();
    assert.equal(user.role, "fan");
    await checkPicks(base, token);
    assert.ok(!("passwordHash" in user));
    assert.equal((await post("auth/signup", account)).status, 409);
    assert.equal(
      (await post("auth/login", { email, password: password + "!" })).status,
      401,
    );
    assert.equal((await post("auth/login", { email, password })).status, 200);
    assert.equal((await post(simulate, {})).status, 401);
    assert.equal((await post(simulate, {}, token)).status, 403);
    await db().user.update({ where: { email }, data: { role: "admin" } });
    assert.equal((await post(simulate, {}, token)).status, 200);
    await db().user.update({ where: { email }, data: { role: "fan" } });
    assert.equal((await post(simulate, {}, token)).status, 403);
    assert.equal((await post("auth/logout", {}, token)).status, 204);
    assert.equal((await post(simulate, {}, token)).status, 401);
  } finally {
    await db().user.deleteMany({ where: { email } });
    await db().$disconnect();
  }
}
