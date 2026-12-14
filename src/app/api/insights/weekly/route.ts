import { requireApiUser } from "@/lib/auth/require-user";
import { apiError, json } from "@/lib/api/response";
import { getWeeklyInsight } from "@/lib/diary/queries";
import { dateSchema } from "@/lib/validations";
import { localDateFor } from "@/lib/utils";
import { toLocale } from "@/lib/i18n/config";

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const requested = new URL(request.url).searchParams.get("start");
    let start = requested ? dateSchema.parse(requested) : localDateFor(new Date(), user.timezone);
    if (!requested) {
      const date = new Date(`${start}T00:00:00.000Z`);
      const day = date.getUTCDay();
      date.setUTCDate(date.getUTCDate() - ((day + 6) % 7));
      start = date.toISOString().slice(0, 10);
    }
    return json({ data: await getWeeklyInsight(user.id, start, toLocale(user.locale), user.preferences?.waterTracking ?? true) });
  } catch (error) { return apiError(error); }
}
