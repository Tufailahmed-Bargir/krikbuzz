import { db } from "@/lib/db";
import { cursor, history, matchId } from "@/lib/history";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const since = cursor.safeParse(
    new URL(request.url).searchParams.get("since") ?? "0",
  );
  if (!matchId.safeParse(id).success || !since.success)
    return Response.json(
      { error: "Invalid match or sequence" },
      { status: 400 },
    );
  const match = await db().match.findUnique({
    where: { id },
    select: { seq: true },
  });
  if (!match) return Response.json({ error: "Unknown match" }, { status: 404 });
  async function* json(through: number, after: number) {
    yield '{"balls":[';
    for await (const row of history(id, after, through)) {
      yield (row.seq === after + 1 ? "" : ",") + JSON.stringify(row.event);
    }
    yield "]}";
  }
  const source = json(match.seq, since.data);
  const stream = new ReadableStream<string>({
    async pull(controller) {
      const item = await source.next();
      if (item.done) controller.close();
      else controller.enqueue(item.value);
    },
    async cancel() {
      await source.return(undefined);
    },
  });
  return new Response(stream.pipeThrough(new TextEncoderStream()), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}
