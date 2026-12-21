"use client";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { deliverySchema, type Delivery } from "./scoring";

export function useDeliveries(initial: Delivery[], sockets: boolean) {
  const cache = useQueryClient();
  const [balls, setBalls] = useState(initial);
  const [status, setStatus] = useState("Connecting");
  useEffect(() => {
    let last = initial[0]?.seq ?? 0;
    let closed = false;
    let retries = 0;
    let timer: ReturnType<typeof setTimeout>;
    let stale: ReturnType<typeof setTimeout>;
    let socket: WebSocket | undefined;
    let nextAttempt = 0;
    const controller = new AbortController();

    function armWatchdog() {
      clearTimeout(stale);
      stale = setTimeout(() => {
        if (closed) return;
        setStatus("Updates delayed");
        if (socket) socket.close();
      }, 8000);
    }

    function accept(raw: unknown) {
      const ball = deliverySchema.parse(raw);
      if (ball.matchId !== "demo" || ball.seq <= last) return;
      if (ball.seq !== last + 1) throw new Error("Sequence gap");
      last = ball.seq;
      retries = 0;
      armWatchdog();
      setStatus("Live");
      if (ball.inningsEnded || ball.score.legalBalls % 6 === 0)
        void cache.invalidateQueries({ queryKey: ["leaderboard"] });
      void cache.invalidateQueries({ queryKey: ["predictions"] });
      setBalls((rows) => [ball, ...rows.slice(0, 5)]);
    }

    async function poll() {
      if (closed) return;
      let delay = 750;
      try {
        const response = await fetch("/api/matches/demo/balls?since=" + last, {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(5000),
          ]),
        });
        if (!response.ok) throw new Error("Replay unavailable");
        const data = await response.json();
        if (closed) return;
        for (const item of data.balls) accept(item);
      } catch {
        if (closed) return;
        delay = 2000;
        setStatus("Offline");
      }
      if (!closed) timer = setTimeout(connect, delay);
    }

    function connect() {
      if (closed) return;
      if (!sockets || Date.now() < nextAttempt || !("WebSocket" in window)) {
        void poll();
        return;
      }
      const url = new URL("/ws", location.href);
      url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
      url.searchParams.set("matchId", "demo");
      url.searchParams.set("since", String(last));
      const ws = new WebSocket(url);
      socket = ws;
      armWatchdog();
      ws.onmessage = ({ data }) => {
        if (closed) return;
        try {
          const message = JSON.parse(data);
          if (message.type === "refresh" && message.topic === "chat") {
            void cache.invalidateQueries({ queryKey: ["chat"] });
            return;
          }
          accept(message);
        } catch {
          ws.close();
        }
      };
      ws.onclose = () => {
        if (closed) return;
        socket = undefined;
        nextAttempt =
          Date.now() +
          Math.min(30000, 1000 * 2 ** Math.min(5, retries++)) +
          Math.random() * 250;
        void poll();
      };
    }
    armWatchdog();
    connect();
    return () => {
      closed = true;
      clearTimeout(timer);
      clearTimeout(stale);
      controller.abort();
      socket?.close();
    };
  }, [initial, cache, sockets]);
  return { balls, status };
}
