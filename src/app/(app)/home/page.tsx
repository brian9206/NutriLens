import { requireUser } from "@/lib/auth/require-user";
import { getDashboard, getDiaryDates, getWeeklyInsight } from "@/lib/diary/queries";
import { localDateFor } from "@/lib/utils";
import { addDays, weekStartFor } from "@/lib/weekly/week";
import { OfflineSnapshotWriter } from "@/components/offline-snapshot";
import { toLocale } from "@/lib/i18n/config";
import { HomeWorkspace } from "./home-workspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requireUser();
  const locale = toLocale(user.locale);
  const today = localDateFor(new Date(), user.timezone);
  const showWater = user.preferences?.waterTracking ?? true;
  const [dashboard, past] = await Promise.all([
    getDashboard(user.id, user.timezone, locale, today),
    getDiaryDates(user.id, [addDays(today, -1), addDays(today, -2)]),
  ]);
  const insight = await getWeeklyInsight(user.id, weekStartFor(today), locale, showWater);
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: user.timezone,
    }).format(new Date()),
  );
  return (
    <>
      <OfflineSnapshotWriter
        enabled={Boolean(user.preferences?.offlineCache)}
        data={{
          date: dashboard.date,
          calories: dashboard.totals.calories,
          target: dashboard.target?.calories ?? null,
          hydrationMl: dashboard.hydrationMl,
          waterTracking: showWater,
          savedAt: "",
        }}
      />
      <HomeWorkspace
        userName={user.name}
        userImage={user.image}
        date={dashboard.date}
        timezone={user.timezone}
        showWater={showWater}
        initialLogs={dashboard.logs}
        initialWater={dashboard.water}
        initialPastLogs={past.logs}
        initialPastWater={past.water}
        target={dashboard.target}
        insightNarrative={insight.narrative}
        initialHour={hour % 24}
      />
    </>
  );
}
