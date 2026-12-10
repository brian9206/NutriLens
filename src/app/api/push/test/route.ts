import webpush from "web-push";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { env } from "@/lib/env";
import { ApiError, apiError, json } from "@/lib/api/response";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale } from "@/lib/i18n/config";

export async function POST() {
  try {
    const user = await requireApiUser();
    if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) throw new ApiError(503, "PUSH_NOT_CONFIGURED", "Push is not configured on this server.");
    webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
    // Notification copy follows the account language.
    const dict = await getDictionary(toLocale(user.locale));
    const subscriptions = await prisma.pushSubscription.findMany({ where: { userId: user.id, revokedAt: null } });
    if (!subscriptions.length) throw new ApiError(409, "NO_SUBSCRIPTION", "Enable browser notifications first.");
    let sent = 0;
    for (const sub of subscriptions) {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify({ title: dict.push.testTitle, body: dict.push.testBody, url: "/account" }));
        sent++;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await prisma.pushSubscription.update({ where: { id: sub.id }, data: { revokedAt: new Date() } });
      }
    }
    return json({ data: { sent } });
  } catch (error) { return apiError(error); }
}
