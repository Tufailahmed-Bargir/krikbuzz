import { db } from "@/lib/db";
import { z } from "zod";

export const cursor = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.int().max(2147483647));
export const matchId = z.string().regex(/^[\w-]{1,64}$/);

export async function* history(id: string, since: number, through: number) {
  while (since < through) {
    const rows = await db().ball.findMany({
      where: { matchId: id, seq: { gt: since, lte: through } },
      orderBy: { seq: "asc" },
      take: 256,
      select: { event: true, seq: true },
    });
    if (!rows.length) throw new Error("Missing delivery");
    for (const row of rows) {
      if (row.seq !== since + 1) throw new Error("Discontinuous delivery log");
      since = row.seq;
      yield row;
    }
  }
}
