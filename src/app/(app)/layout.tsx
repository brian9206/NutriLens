import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { AppShell } from "@/components/navigation/app-shell";
import { Providers } from "@/components/providers";
import { LocaleCookieSync } from "@/components/locale-cookie-sync";
import { resolveLocale } from "@/lib/i18n/locale";
import { toLocale } from "@/lib/i18n/config";

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (!user.onboardingCompletedAt) redirect("/onboarding");
  // The account row is authoritative for authenticated pages. If it disagrees with the
  // request locale (stale cookie on a new device), sync the cookie once on the client.
  const requestLocale = await resolveLocale();
  const accountLocale = toLocale(user.locale);
  return (
    <Providers>
      <LocaleCookieSync current={requestLocale} expected={accountLocale} />
      <AppShell>{children}</AppShell>
    </Providers>
  );
}
