import * as webpush from "web-push";
import { db } from "@/lib/db";
import { deliverySchema } from "@/features/match/scoring";

export async function notifyWickets() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_CONTACT;
  if (!publicKey || !privateKey || !subject) return;
  const row = await db().ball.findFirst({
    where: {
      wicket: true,
      matchId: "demo",
      notified: false,
      scheduledAt: { gte: new Date(Date.now() - 30000) },
    },
    orderBy: { seq: "desc" },
  });
  if (!row) return;
  const claim = await db().ball.updateMany({
    where: { matchId: row.matchId, seq: row.seq, notified: false },
    data: { notified: true },
  });
  if (!claim.count) return;
  const b = deliverySchema.parse(row.event);
  const payload = JSON.stringify({
    seq: b.seq,
    body:
      (b.innings === 1 ? "Mumbai" : "Chennai") +
      " · " +
      b.score.total +
      "/" +
      b.score.wickets +
      " after " +
      b.overs +
      " overs",
  });
  const devices = await db().pushDevice.findMany();
  for (let i = 0; i < devices.length; i += 20) {
    await Promise.all(
      devices.slice(i, i + 20).map(async ({ endpoint, p256dh, auth }) => {
        try {
          await webpush.sendNotification(
            { endpoint, keys: { p256dh, auth } },
            payload,
            {
              vapidDetails: { subject, publicKey, privateKey },
              TTL: 30,
              timeout: 4000,
            },
          );
        } catch (error) {
          if (
            error instanceof webpush.WebPushError &&
            [404, 410].includes(error.statusCode)
          )
            await db().pushDevice.deleteMany({ where: { endpoint } });
          else console.error("Wicket notification delivery failed");
        }
      }),
    );
  }
}
