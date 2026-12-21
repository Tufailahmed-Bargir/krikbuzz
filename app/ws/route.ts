import { sameOrigin } from "@/lib/origin";
import { upgradeWebSocket } from "@vercel/functions";
import { attach } from "@/features/match/hub";
import { cursor, matchId } from "@/lib/history";

export const runtime = "nodejs";
export const maxDuration = 240;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = matchId.safeParse(params.get("matchId"));
  const since = cursor.safeParse(params.get("since") ?? "0");
  if (!id.success || !since.success || id.data !== "demo")
    return Response.json({ error: "Invalid match or cursor" }, { status: 400 });
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket")
    return Response.json({ error: "WebSocket required" }, { status: 426 });
  const origin = request.headers.get("origin");
  if (origin && !sameOrigin(request))
    return new Response(null, { status: 403 });
  return upgradeWebSocket((socket) => attach(socket, id.data, since.data), {
    maxPayload: 4096,
  });
}
