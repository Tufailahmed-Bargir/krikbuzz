"use client";

import { useOfflineScore } from "./offline";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { deliverySchema, type Delivery } from "./scoring";

export function LiveScore({ initial }: { initial: Delivery[] }) {
  const cache = useQueryClient();
  const [balls, setBalls] = useState(initial);
  const [status, setStatus] = useState("Connecting");
  useEffect(() => {
    let last = initial[0]?.seq ?? 0;
    let closed = false;
    let timer: ReturnType<typeof setTimeout>;
    let socket: WebSocket;
    let retries = 0;
    function accept(raw: unknown) {
      const ball = deliverySchema.parse(raw);
      if (ball.matchId !== "demo" || ball.seq <= last) return;
      if (ball.seq !== last + 1) throw new Error("Sequence gap");
      last = ball.seq;
      if (ball.inningsEnded || ball.score.legalBalls % 6 === 0)
        void cache.invalidateQueries({ queryKey: ["leaderboard"] });
      void cache.invalidateQueries({ queryKey: ["predictions"] });
      setBalls((rows) => [ball, ...rows.slice(0, 5)]);
    }
    async function recover() {
      if (closed) return;
      setStatus("Reconnecting");
      try {
        const response = await fetch("/api/matches/demo/balls?since=" + last, {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Replay unavailable");
        const data = await response.json();
        if (closed) return;
        for (const item of data.balls) accept(item);
        setStatus("Polling");
      } catch {
        if (!closed) setStatus("Offline");
      }
      if (!closed)
        timer = setTimeout(
          connect,
          Math.min(2000, 500 * 2 ** retries++) + Math.random() * 250,
        );
    }
    function connect() {
      const url = new URL("/ws", location.href);
      url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
      url.searchParams.set("matchId", "demo");
      url.searchParams.set("since", String(last));
      socket = new WebSocket(url);
      socket.onopen = () => {
        retries = 0;
        setStatus("Connected");
      };
      socket.onmessage = ({ data }) => {
        try {
          const message = JSON.parse(data);
          if (message.type === "refresh" && message.topic === "chat") {
            void cache.invalidateQueries({ queryKey: ["chat"] });
            return;
          }
          accept(message);
        } catch {
          socket.close();
        }
      };
      socket.onclose = recover;
    }
    connect();
    return () => {
      closed = true;
      clearTimeout(timer);
      socket.close();
    };
  }, [initial, cache]);
  const current = balls[0];
  useOfflineScore(current);
  if (!current)
    return <p role="status">{status} · Waiting for the first delivery.</p>;
  const { score, innings, cycle } = current;
  const team = innings === 1 ? "Mumbai" : "Chennai";
  return (
    <section
      aria-label="Demo score"
      className="rounded-3xl border border-white/10 bg-[#102628] p-6 sm:p-9"
    >
      <div className="flex flex-wrap justify-between gap-2 text-sm text-slate-300">
        <span>
          Match {cycle} · Innings {innings}
        </span>
        <span role="status" className="text-lime-300">
          {status}
        </span>
      </div>
      <h2 className="mt-8 text-xl font-bold">
        {team}{" "}
        <span className="font-normal text-slate-300">
          vs {innings === 1 ? "Chennai" : "Mumbai"}
        </span>
      </h2>
      <div
        aria-live="polite"
        aria-atomic="true"
        className="my-3 flex flex-wrap items-baseline gap-4"
      >
        <strong className="text-6xl tracking-tight sm:text-7xl">
          {score.total}/{score.wickets}
        </strong>
        <span>{current.overs} overs</span>
      </div>
      <p className="text-sm text-slate-300">
        Run rate {current.runRate.toFixed(2)}{" "}
        {score.target && " · Target " + score.target}
        {current.inningsEnded && " · Innings complete"}
      </p>
      <div className="mt-5 flex flex-wrap gap-4 text-sm text-teal-100">
        <span>Striker #{score.striker}</span>
        <span>Partner #{score.partner}</span>
        <span>Bowler #{current.bowler}</span>
      </div>
      <div className="mt-8 border-t border-white/10 pt-6">
        <h3 className="mb-4 text-sm font-semibold">Latest deliveries</h3>
        <ol className="flex gap-2">
          {balls
            .filter((b) => b.cycle === cycle && b.innings === innings)
            .reverse()
            .map((b) => (
              <li
                key={b.seq}
                className={
                  "grid size-9 place-items-center rounded-full text-sm font-bold " +
                  (b.wicket
                    ? "bg-rose-300 text-black"
                    : b.runs >= 4
                      ? "bg-lime-300 text-black"
                      : "bg-white/10")
                }
              >
                {b.outcome}
              </li>
            ))}
        </ol>
        <p className="mt-4 text-xs text-slate-300">Delivery #{current.seq}</p>
      </div>
    </section>
  );
}
