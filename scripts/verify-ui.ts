import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import "dotenv/config";
import { chromium } from "playwright-core";
import { randomUUID } from "node:crypto";
import { opening } from "@/features/match/scoring";
import { db } from "@/lib/db";
import assert from "node:assert/strict";

if (!process.env.DATABASE_URL?.includes("@127.0.0.1:"))
  throw new Error("Local tests only");
const email = randomUUID() + "@example.com";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const server = spawn(
  "node",
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "38128",
  ],
  { stdio: "inherit", env: { ...process.env, AUTH_TRUST_HOST: "true" } },
);
const context = await browser.newContext({
  viewport: { width: 375, height: 812 },
});
const page = await context.newPage();
page.setDefaultTimeout(15000);
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw Error("Server exited");
    try {
      if ((await fetch("http://127.0.0.1:38128/api/health")).ok) break;
    } catch {
      await sleep(250);
    }
  }
  for (const path of ["/robots.txt", "/sitemap.xml", "/opengraph-image"]) {
    const res = await fetch("http://127.0.0.1:38128" + path);
    assert.equal(res.status, 200, path);
  }
  await page.goto("http://127.0.0.1:38128");
  await page.getByRole("heading", { name: "Krikbuzz Live" }).waitFor();
  for (const width of [375, 768, 1366]) {
    await page.setViewportSize({ width, height: 825 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Horizontal overflow at " + width,
    );
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("New here?", { exact: false }).click();
  await page.getByLabel("Display name").fill("Test fan");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(randomUUID());
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await page.getByRole("button", { name: /Sign out/ }).waitFor();
  await page.getByLabel("Chat message").waitFor();
  const id = "browser-" + randomUUID();
  await db().match.create({ data: { id, state: opening() } });
  try {
    const statuses = await page.evaluate(async (match) => {
      return Promise.all(
        [
          [
            "matches/" + match + "/predictions",
            { innings: 1, over: 1, bucket: "6-10" },
          ],
          ["matches/demo/chat", { text: "" }],
          ["notifications", {}],
        ].map(
          async ([path, body]) =>
            (
              await fetch("/api/" + path, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
              })
            ).status,
        ),
      );
    }, id);
    // Invalid chat and notification bodies reach validation only after authentication.
    assert.deepEqual(statuses, [201, 400, 400]);
  } finally {
    await db().prediction.deleteMany({ where: { matchId: id } });
    await db().match.delete({ where: { id } });
  }
  await page.waitForFunction(
    async () => !!(await caches.match("/offline-score")),
  );
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByText(/Offline snapshot/).waitFor();
  const text = await page.locator("body").innerText();
  assert.ok(!text.includes(email) && !text.includes("Test fan"));
  await context.setOffline(false);
  await page.goto("http://127.0.0.1:38128");
  await page.getByRole("button", { name: /Sign out/ }).waitFor();
  const previous = page.getByRole("button", { name: "Previous match" });
  await previous.click();
  assert.equal(await previous.getAttribute("aria-pressed"), "true");
  await context.clearCookies();
  await page
    .getByRole("button", { name: "Sign in", exact: true })
    .waitFor({ timeout: 15000 });
  assert.equal(await page.getByLabel("Chat message").count(), 0);
  assert.deepEqual(errors, []);
  process.stdout.write(
    "Responsive layouts, signup, session and offline score passed.\n",
  );
} finally {
  server.kill();
  await browser.close();
  await db().user.deleteMany({ where: { email } });
  await db().$disconnect();
}
