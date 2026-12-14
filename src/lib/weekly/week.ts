// Week math for the weekly report. Everything here is pure and operates on the
// ISO `localDate` strings the diary already stores, so no timezone re-bucketing
// happens at read time: `localDateFor` decided the day when the entry was written.

/** Monday of the week containing `date` (YYYY-MM-DD), as YYYY-MM-DD. */
export function weekStartFor(date: string) {
  const start = new Date(`${date}T00:00:00.000Z`);
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  return start.toISOString().slice(0, 10);
}

/** The seven dates of the week starting at `start`, Monday first. */
export function weekDates(start: string) {
  const monday = new Date(`${start}T00:00:00.000Z`);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setUTCDate(day.getUTCDate() + index);
    return day.toISOString().slice(0, 10);
  });
}

/** Moves a Monday-start date by whole weeks. */
export function shiftWeek(start: string, weeks: number) {
  const day = new Date(`${start}T00:00:00.000Z`);
  day.setUTCDate(day.getUTCDate() + weeks * 7);
  return day.toISOString().slice(0, 10);
}

export function isCurrentWeek(start: string, today: string) {
  return weekStartFor(today) === start;
}

export function addDays(date: string, days: number) {
  const day = new Date(`${date}T00:00:00.000Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/**
 * Display range for a week. Dates are formatted as UTC because the stored
 * `localDate` is already the user's local calendar day.
 */
export function formatWeekRange(start: string, locale: string) {
  const end = addDays(start, 6);
  const format = (value: string) =>
    new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" }).format(
      new Date(`${value}T00:00:00.000Z`),
    );
  return `${format(start)} – ${format(end)}`;
}

/** Weekday label for a stored local date, Monday-first ordering applied by `weekDates`. */
export function formatWeekday(date: string, locale: string, width: "short" | "narrow" = "short") {
  return new Intl.DateTimeFormat(locale, { weekday: width, timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00.000Z`),
  );
}
