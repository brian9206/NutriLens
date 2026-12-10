import { requireApiUser } from "@/lib/auth/require-user";
import { apiError, json } from "@/lib/api/response";
import { getDashboard } from "@/lib/diary/queries";
import { dateSchema } from "@/lib/validations";
import { toLocale } from "@/lib/i18n/config";

export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const raw = new URL(request.url).searchParams.get("date");
    const date = raw ? dateSchema.parse(raw) : undefined;
    return json({ data: await getDashboard(user.id, user.timezone, toLocale(user.locale), date) });
  } catch (error) { return apiError(error); }
}
