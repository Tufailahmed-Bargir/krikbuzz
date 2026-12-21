import { db } from "@/lib/db";

export async function GET() {
  const matches = await db().match.findMany({
    select: { id: true, state: true, seq: true },
  });
  return Response.json({ matches });
}
