import Link from "next/link";
import {
  Bookmark,
  ChevronRight,
  Download,
  NotebookText,
  Shield,
  UserRound,
} from "lucide-react";
import { requireUser } from "@/lib/auth/require-user";
import { prisma } from "@/lib/db";
import { AppHeader } from "@/components/navigation/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { AccountPreferences } from "./account-preferences";
import { DeleteAccount } from "./delete-account";
import { LanguageSelect } from "./language-select";
import { SignOutButton } from "./sign-out-button";
import { effectiveTargetFor } from "@/lib/db/profile";
import { localDateFor } from "@/lib/utils";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { toLocale, localizedHref } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/t";
import { appVersion } from "@/lib/version";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await requireUser();
  // Authenticated routes are DB-driven: the saved account locale wins over the cookie
  // and over Accept-Language, so a signed-in user always sees their chosen language.
  const locale = toLocale(user.locale);
  const dict = await getDictionary(locale);
  const t = createTranslator(locale, dict);
  const acc = dict.account;
  const target = await effectiveTargetFor(user.id, localDateFor(new Date(), user.timezone));
  const sessions = await prisma.session.count({
    where: { userId: user.id, expires: { gt: new Date() } },
  });
  const allergies = await prisma.userAllergy.findMany({
    where: { userId: user.id },
    include: { allergy: true },
  });
  const waterTracking = user.preferences?.waterTracking ?? true;
  const targetItems: [string, string][] = target
    ? [
        [acc.calories, `${target.calories} ${dict.common.kcal}`],
        [acc.protein, `${Number(target.proteinGrams)} ${dict.common.grams}`],
        [acc.carbs, `${Number(target.carbsGrams)} ${dict.common.grams}`],
        [acc.fats, `${Number(target.fatsGrams)} ${dict.common.grams}`],
        ...(waterTracking
          ? ([[acc.water, `${target.hydrationMl} ${dict.common.ml}`]] as [string, string][])
          : []),
      ]
    : [];
  const profileItems = user.profile
    ? [
        [acc.age, `${user.profile.age}`],
        [acc.weight, `${Number(user.profile.weightKg)} kg`],
        [acc.height, `${Number(user.profile.heightCm)} cm`],
      ]
    : [];

  return (
    <>
      <AppHeader name={user.name} image={user.image} />
      <div className="page-shell">
        <header className="border-b border-hairline pb-5">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">
            {acc.title}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-subtle">{acc.subtitle}</p>
        </header>

        <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:items-start lg:gap-12">
          <section aria-labelledby="profile-heading" className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
              <h2 id="profile-heading" className="font-display text-xl font-bold text-ink">
                {acc.profile}
              </h2>
              <Button asChild size="sm" variant="outline">
                <Link href="/onboarding">{dict.common.edit}</Link>
              </Button>
            </div>

            <div className="mt-5 flex items-center gap-4">
              <Avatar
                name={user.name}
                src={user.image}
                className="size-20 shrink-0 text-2xl"
              />
              <div className="min-w-0">
                <p className="truncate font-display text-2xl font-bold tracking-tight text-ink">
                  {user.name ?? acc.defaultName}
                </p>
                <p className="mt-0.5 truncate text-sm text-subtle">{user.email}</p>
                <p className="mt-2 text-xs font-bold uppercase tracking-widest text-accent">
                  {t("account.memberSince", { year: user.createdAt.getFullYear() })}
                </p>
              </div>
            </div>

            <div className="mt-5 overflow-hidden rounded-lg border border-hairline bg-panel">
              <div className="px-4 py-3">
                <h3 className="font-display text-base font-bold text-ink">
                  {acc.personalInformation}
                </h3>
                <p className="mt-1 text-sm text-subtle">
                  {user.profile
                    ? `${user.profile.goal.replaceAll("_", " ")} · ${user.profile.diet.replaceAll("_", " ")}`
                    : acc.profileIncomplete}
                </p>
              </div>
              {user.profile && (
                <dl className="grid grid-cols-3 gap-px border-t border-hairline bg-hairline">
                  {profileItems.map(([label, value]) => (
                    <div key={label} className="bg-panel px-3 py-3 text-center">
                      <dt className="text-sm text-subtle">{label}</dt>
                      <dd className="mt-1 text-base font-semibold tabular-nums text-ink">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {allergies.length > 0 && (
                <p className="border-t border-hairline px-4 py-3 text-sm text-red-300">
                  {t("account.avoiding", { list: allergies.map((a) => a.allergy.name).join(", ") })}
                </p>
              )}
            </div>

            <div className="mt-4 overflow-hidden rounded-lg border border-hairline bg-panel">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <h3 className="font-display text-base font-bold text-ink">
                  {acc.nutritionTargets}
                </h3>
                <Button asChild size="sm" variant="outline">
                  <Link href="/account/targets">{acc.newTargetVersion}</Link>
                </Button>
              </div>
              {target ? (
                <dl className="grid grid-cols-2 gap-px border-t border-hairline bg-hairline sm:grid-cols-3">
                  {targetItems.map(([label, value]) => (
                    <div key={label} className="bg-panel px-4 py-3">
                      <dt className="text-sm text-subtle">{label}</dt>
                      <dd className="mt-1 text-base font-semibold tabular-nums text-ink">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="border-t border-hairline px-4 py-3 text-sm text-subtle">
                  {acc.noTargetSet}
                </p>
              )}
            </div>
          </section>

          <section aria-labelledby="settings-heading" className="min-w-0">
            <div className="border-b border-hairline pb-3">
              <h2 id="settings-heading" className="font-display text-xl font-bold text-ink">
                {acc.settings}
              </h2>
              <p className="mt-1 text-sm leading-5 text-subtle">{acc.settingsCopy}</p>
            </div>

            <div className="mt-5 overflow-hidden rounded-lg border border-hairline bg-panel">
              <h3 className="px-4 pt-4 font-display text-base font-bold text-ink">
                {acc.preferences}
              </h3>
              <div className="mt-2 divide-y divide-hairline">
                <LanguageSelect />
                <AccountPreferences
                  waterTracking={waterTracking}
                  offlineCache={user.preferences?.offlineCache ?? false}
                />
              </div>
            </div>

            <nav
              aria-labelledby="data-support-heading"
              className="mt-4 overflow-hidden rounded-lg border border-hairline bg-panel"
            >
              <h3
                id="data-support-heading"
                className="px-4 pt-4 font-display text-base font-bold text-ink"
              >
                {acc.dataSupport}
              </h3>
              <div className="mt-2 divide-y divide-hairline">
                <AccountLink
                  href="/account/sessions"
                  icon={<Shield className="size-4" aria-hidden />}
                  label={acc.privacySessions}
                  copy={t("account.activeSessions", { count: sessions })}
                />
                <AccountLink
                  href="/diary"
                  icon={<NotebookText className="size-4" aria-hidden />}
                  label={acc.foodDiary}
                  copy={acc.foodDiaryCopy}
                />
                <AccountLink
                  href="/diary/history?filter=bookmarked"
                  icon={<Bookmark className="size-4" aria-hidden />}
                  label={acc.savedFoods}
                  copy={acc.savedFoodsCopy}
                />
                <AccountLink
                  href="/account/help"
                  icon={<UserRound className="size-4" aria-hidden />}
                  label={acc.help}
                  copy={acc.helpCopy}
                />
                {/* A JSON file download, not a page navigation - <Link> would not stream the file. */}
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a
                  href="/api/account/export"
                  className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
                >
                  <Download className="size-4 shrink-0 text-subtle" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">
                      {acc.exportData}
                    </span>
                    <span className="block text-sm text-subtle">{acc.exportDataCopy}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-faint" aria-hidden />
                </a>
              </div>
            </nav>

            <div className="mt-4">
              <SignOutButton />
            </div>

            <div className="mt-4">
              <DeleteAccount />
            </div>
          </section>
        </div>

        <footer className="mt-10 border-t border-hairline pt-4 text-center text-sm text-subtle">
          NutriLens v{appVersion} · {locale === "zh-TW" ? "繁體中文" : "English"} ·{" "}
          <Link
            href={localizedHref("/privacy", locale)}
            className="underline hover:text-subtle"
          >
            {dict.marketing.privacy}
          </Link>{" "}
          ·{" "}
          <Link href={localizedHref("/terms", locale)} className="underline hover:text-subtle">
            {dict.marketing.terms}
          </Link>
        </footer>
      </div>
    </>
  );
}

function AccountLink({
  href,
  icon,
  label,
  copy,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  copy: string;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60"
    >
      <span className="shrink-0 text-subtle">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        <span className="block text-sm text-subtle">{copy}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-faint" aria-hidden />
    </Link>
  );
}
