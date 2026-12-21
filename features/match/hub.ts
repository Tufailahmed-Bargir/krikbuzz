import type { WebSocket } from "ws";
import { channel, connect } from "@/lib/redis";
import { db } from "@/lib/db";
import { history } from "@/lib/history";
import { deliverySchema, type Delivery } from "./scoring";

type Listener = (ball: Delivery | number | "chat") => void;
export function createHub() {
  const rooms = new Map<string, ReturnType<typeof createRoom>>();

  function createRoom(id: string) {
    const subscribers = new Set<Listener>();
    const broker = connect();
    const ready = broker.subscribe(channel(id));
    broker.on("message", (_, raw) => {
      try {
        const event = JSON.parse(raw);
        if (event?.type === "refresh" && event.topic === "chat") {
          for (const notify of subscribers) notify("chat");
          return;
        }
        const ball = deliverySchema.parse(event);
        if (ball.matchId !== id) return;
        for (const notify of subscribers) notify(ball);
      } catch {
        console.error("Invalid match event");
      }
    });
    // A Pub/Sub failure can lose the final message even if no later ball arrives.
    const check = setInterval(() => {
      void db()
        .match.findUnique({ where: { id }, select: { seq: true } })
        .then((match) => {
          if (match) for (const notify of subscribers) notify(match.seq);
        })
        .catch(() => console.error("Hub reconciliation delayed"));
    }, 5000);
    return {
      ready,
      subscribers,
      close() {
        clearInterval(check);
        broker.disconnect();
        rooms.delete(id);
      },
    };
  }

  return function attach(socket: WebSocket, id: string, since: number) {
    const room = rooms.get(id) ?? createRoom(id);
    rooms.set(id, room);
    let last = since;
    let closed = false;
    let replaying = false;
    let alive = true;
    const pending = new Map<number, Delivery>();
    const cleanup = () => {
      if (closed) return;
      closed = true;
      clearInterval(heartbeat);
      room.subscribers.delete(notify);
      if (room.subscribers.size === 0) room.close();
    };
    const heartbeat = setInterval(() => {
      if (!alive) return socket.terminate();
      alive = false;
      socket.ping();
    }, 20000);
    socket.on("pong", () => {
      alive = true;
    });
    socket.once("close", cleanup);
    socket.on("error", () => socket.terminate());

    function send(seq: number, event: unknown) {
      if (closed || socket.readyState !== 1) return false;
      if (socket.bufferedAmount > 1024 * 1024) {
        socket.close(1013, "Reconnect with last sequence");
        return false;
      }
      socket.send(JSON.stringify(event));
      last = seq;
      pending.delete(seq);
      return true;
    }

    async function reconcile() {
      if (closed || replaying) return;
      replaying = true;
      try {
        await room.ready;
        const match = await db().match.findUnique({
          where: { id },
          select: { seq: true },
        });
        if (!match || last > match.seq) {
          socket.close(1008, "Unknown match or invalid cursor");
          return;
        }
        for await (const row of history(id, last, match.seq)) {
          if (closed || !send(row.seq, row.event)) return;
        }
        while (pending.has(last + 1)) {
          if (!send(last + 1, pending.get(last + 1))) return;
        }
      } catch {
        socket.close(1011, "Replay temporarily unavailable");
      } finally {
        replaying = false;
      }
    }

    function notify(ball: Delivery | number | "chat") {
      if (ball === "chat") {
        if (!closed && socket.readyState === 1)
          socket.send(JSON.stringify({ type: "refresh", topic: ball }));
        return;
      }
      if (closed) return;
      if (typeof ball === "number") {
        if (last < ball) void reconcile();
        return;
      }
      if (ball.seq <= last) return;
      if (!replaying && ball.seq === last + 1) {
        send(ball.seq, ball);
        return;
      }
      if (pending.size >= 256) {
        socket.close(1013, "Replay buffer full");
        return;
      }
      pending.set(ball.seq, ball);
      void reconcile();
    }
    room.subscribers.add(notify);
    void reconcile();
  };
}
export const attach = createHub();
