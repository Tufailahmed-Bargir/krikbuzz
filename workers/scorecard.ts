/// <reference lib="webworker" />
import { deliverySchema } from "../features/match/scoring";
const worker = self as unknown as ServiceWorkerGlobalScope;
worker.addEventListener("push", (event) => {
  if (!event.data) return;
  const { seq, body } = event.data.json();
  event.waitUntil(
    worker.registration.showNotification("Wicket! · Krikbuzz Live", {
      body,
      tag: "wicket-" + seq,
      icon: "/icons/192",
    }),
  );
});
worker.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(worker.clients.openWindow("/"));
});
const version = "krikbuzz-score-v1";

worker.addEventListener("install", (event) =>
  event.waitUntil(worker.skipWaiting()),
);
worker.addEventListener("activate", (event) =>
  event.waitUntil(worker.clients.claim()),
);
worker.addEventListener("message", (event) => {
  const parsed = deliverySchema.safeParse(event.data);
  if (!parsed.success || parsed.data.matchId !== "demo") return;
  const b = parsed.data;
  // Only render validated numeric score fields. Never cache account HTML or API credentials.
  const score =
    (b.innings === 1 ? "Mumbai" : "Chennai") +
    " " +
    b.score.total +
    "/" +
    b.score.wickets;
  const body = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline score | Krikbuzz</title><style>body{background:#f8f5f0;color:#1f1511;font:1rem/1.6 system-ui;padding:8vw}h1{font-size:3rem;line-height:1.1;letter-spacing:-.03em}a{color:#ad450b}</style><main><p>Krikbuzz Live · Offline snapshot</p><h1>${score}</h1><p>Match ${b.cycle} · Innings ${b.innings}</p><p>${Math.floor(b.score.legalBalls / 6)}.${b.score.legalBalls % 6} overs · Run rate ${b.runRate}</p><p>Delivery #${b.seq} · Saved ${new Date().toUTCString()}</p><a href="/">Reconnect to live scores</a></main></html>`;
  event.waitUntil(
    caches.open(version).then((cache) =>
      cache.put(
        "/offline-score",
        new Response(body, {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
      ),
    ),
  );
});
worker.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.mode !== "navigate" ||
    url.origin !== worker.location.origin ||
    url.pathname !== "/"
  )
    return;
  event.respondWith(
    fetch(event.request).catch(
      async () =>
        (await caches.match("/offline-score")) ??
        new Response("Connect once to save an offline score.", { status: 503 }),
    ),
  );
});
