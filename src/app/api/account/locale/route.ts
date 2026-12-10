import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth/require-user";
import { apiError, json, readJson } from "@/lib/api/response";
import { localeSchema } from "@/lib/validations";
import { LOCALE_COOKIE } from "@/lib/i18n/config";

const bodySchema = z.object({ locale: localeSchema });
const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * Persists the account language choice.
 *
 * The cookie is written here rather than during render because `cookies().set` is only
 * allowed in Server Functions and Route Handlers. Writing the DB row and the cookie
 * together keeps them in sync, so the root layout's `<html lang>` (cookie/header driven)
 * never disagrees with the page content (DB driven).
 */
export async function PUT(request: Request) {
  try {
    const user = await requireApiUser();
    const { locale } = bodySchema.parse(await readJson(request));
    await prisma.user.update({ where: { id: user.id }, data: { locale } });
    const cookieStore = await cookies();
    cookieStore.set(LOCALE_COOKIE, locale, { path: "/", maxAge: ONE_YEAR, sameSite: "lax" });
    return json({ data: { locale } });
  } catch (error) {
    return apiError(error);
  }
}
