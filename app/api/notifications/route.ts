import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser, problem } from "@/features/auth/identity";
const endpoint = z
  .url()
  .max(2048)
  .refine((value) => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      !url.password &&
      [
        "fcm.googleapis.com",
        "updates.push.services.mozilla.com",
        "web.push.apple.com",
        "notify.windows.com",
      ].some(
        (domain) =>
          url.hostname === domain || url.hostname.endsWith("." + domain),
      )
    );
  });
const key = z.string().regex(/^[a-zA-Z0-9_-]+$/);
const schema = z.object({
  endpoint,
  keys: z.object({ p256dh: key.length(87), auth: key.length(22) }),
});
export async function POST(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const result = schema.safeParse(await request.json().catch(() => null));
  if (!result.success) return problem("Invalid browser subscription.", 400);
  const { endpoint, keys } = result.data;
  const row = await db().pushDevice.upsert({
    where: { endpoint },
    create: { endpoint, ...keys, userId: user.id },
    update: {},
    select: { userId: true },
  });
  if (row.userId !== user.id)
    return problem("This device belongs to a different account.", 409);
  return Response.json({ ok: true });
}
export async function DELETE(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const result = z
    .object({ endpoint })
    .safeParse(await request.json().catch(() => null));
  if (!result.success) return problem("Invalid endpoint.", 400);
  await db().pushDevice.deleteMany({
    where: { endpoint: result.data.endpoint, userId: user.id },
  });
  return Response.json({ ok: true });
}
