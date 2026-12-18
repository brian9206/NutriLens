import { describe, expect, it } from "vitest";
import { addDays, formatWeekRange, isCurrentWeek, shiftWeek, weekDates, weekStartFor } from "@/lib/weekly/week";
import { buildDailyCalories, buildInsightMetrics, differenceTone, sumWeek } from "@/lib/weekly/summary";

const day = (date: string) => new Date(`${date}T00:00:00.000Z`);

describe("week boundaries", () => {
  it("starts every week on Monday", () => {
    // 2026-12-14 is a Monday; Sunday 2026-12-20 belongs to the same week.
    expect(weekStartFor("2026-12-14")).toBe("2026-12-14");
    expect(weekStartFor("2026-12-20")).toBe("2026-12-14");
    expect(weekStartFor("2026-12-13")).toBe("2026-12-07");
  });

  it("spans year boundaries", () => {
    expect(weekDates("2026-12-28")).toEqual([
      "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31",
      "2027-01-01", "2027-01-02", "2027-01-03",
    ]);
    expect(weekStartFor("2027-01-01")).toBe("2026-12-28");
  });

  it("moves by whole weeks and single days", () => {
    expect(shiftWeek("2026-12-14", -1)).toBe("2026-12-07");
    expect(shiftWeek("2026-12-14", 2)).toBe("2026-12-28");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("knows the current week and formats the range", () => {
    expect(isCurrentWeek("2026-12-14", "2026-12-17")).toBe(true);
    expect(isCurrentWeek("2026-12-07", "2026-12-17")).toBe(false);
    expect(formatWeekRange("2026-12-14", "en-US")).toBe("Dec 14 – Dec 20");
  });
});

describe("daily calorie aggregation", () => {
  it("renders all seven days and treats days without entries as zero", () => {
    const days = buildDailyCalories(
      "2026-12-14",
      [
        { localDate: day("2026-12-14"), calories: 2000, proteinGrams: 100, foodName: "Oats" },
        { localDate: day("2026-12-16"), calories: 1500, proteinGrams: 80, foodName: "Rice" },
      ],
      new Map([["2026-12-14", 2100], ["2026-12-15", 2100], ["2026-12-16", 2100]]),
    );
    expect(days).toHaveLength(7);
    expect(days.map((entry) => entry.calories)).toEqual([2000, 0, 1500, 0, 0, 0, 0]);
    expect(days[1]).toMatchObject({ calories: 0, loggedEntries: 0, partial: false, target: 2100 });
    expect(days[6].target).toBeNull();
  });

  it("keeps unknown calorie values out of the total and flags the day", () => {
    const days = buildDailyCalories(
      "2026-12-14",
      [
        { localDate: day("2026-12-14"), calories: 500, proteinGrams: 20, foodName: "Toast" },
        { localDate: day("2026-12-14"), calories: null, proteinGrams: null, foodName: "Unknown" },
      ],
      new Map(),
    );
    expect(days[0]).toMatchObject({ calories: 500, partial: true, loggedEntries: 2, rating: null });
  });

  it("assigns each day's overall grade from its rated entries", () => {
    const days = buildDailyCalories(
      "2026-12-14",
      [
        { localDate: day("2026-12-14"), calories: 300, proteinGrams: 20, foodName: "A", rating: "A+" },
        { localDate: day("2026-12-14"), calories: 200, proteinGrams: 10, foodName: "B", rating: "a+" },
        { localDate: day("2026-12-15"), calories: 400, proteinGrams: 20, foodName: "C", rating: "B" },
        { localDate: day("2026-12-15"), calories: 100, proteinGrams: 5, foodName: "D", rating: null },
        { localDate: day("2026-12-16"), calories: 500, proteinGrams: 30, foodName: "E" },
      ],
      new Map(),
    );
    expect(days[0].rating).toBe("A+");
    expect(days[1].rating).toBe("B");
    expect(days[2].rating).toBeNull();
    expect(days[3].rating).toBeNull();
  });
});

describe("week totals and difference", () => {
  const days = buildDailyCalories(
    "2026-12-14",
    [
      { localDate: day("2026-12-14"), calories: 1800, proteinGrams: 90, foodName: "A" },
      { localDate: day("2026-12-15"), calories: 2200, proteinGrams: 95, foodName: "B" },
    ],
    new Map([["2026-12-14", 2000], ["2026-12-15", 2000]]),
  );

  it("compares logged intake against only the logged days' targets", () => {
    const totals = sumWeek(days);
    expect(totals.calories).toBe(4000);
    expect(totals.target).toBe(4000);
    expect(totals.difference).toBe(0);
    expect(totals.loggedDays).toBe(2);
    expect(totals.unknownDays).toBe(5);
  });

  it("does not charge an unrecorded day as deficit", () => {
    // One logged day at 1500 against a 2000 target. The other six days have no
    // records, so they must not be counted as 6 x 2000 kcal of deficit.
    const totals = sumWeek(buildDailyCalories(
      "2026-12-14",
      [{ localDate: day("2026-12-14"), calories: 1500, proteinGrams: 70, foodName: "A" }],
      new Map(weekDates("2026-12-14").map((date) => [date, 2000])),
    ));
    expect(totals.target).toBe(2000);
    expect(totals.difference).toBe(-500);
    expect(totals.unknownDays).toBe(6);
    expect(differenceTone(totals.difference)).toBe("under");
  });

  it("is unknown when nothing was logged", () => {
    const totals = sumWeek(buildDailyCalories(
      "2026-12-14",
      [],
      new Map(weekDates("2026-12-14").map((date) => [date, 2000])),
    ));
    expect(totals).toMatchObject({ calories: 0, target: null, difference: null, loggedDays: 0, unknownDays: 7 });
    expect(differenceTone(totals.difference)).toBe("unknown");
  });

  it("keeps the week total for all known calories, including empty days as zero", () => {
    const totals = sumWeek(days);
    // 4000 known across the two logged days; the five empty days contribute 0.
    expect(totals.calories).toBe(4000);
  });

  it("colours under green, over red, and even grey", () => {
    expect(differenceTone(-300)).toBe("under");
    expect(differenceTone(300)).toBe("over");
    expect(differenceTone(0)).toBe("even");
    expect(differenceTone(0.4)).toBe("even");
    expect(differenceTone(null)).toBe("unknown");
  });

  it("reports a missing target instead of assuming zero", () => {
    const totals = sumWeek(buildDailyCalories(
      "2026-12-14",
      [{ localDate: day("2026-12-14"), calories: 1200, proteinGrams: 60, foodName: "A" }],
      new Map(),
    ));
    expect(totals).toMatchObject({ calories: 1200, target: null, difference: null });
  });
});

describe("insight metrics", () => {
  it("averages only days that have records", () => {
    const metrics = buildInsightMetrics(
      [
        { localDate: day("2026-12-14"), calories: 1000, proteinGrams: 50, foodName: "A" },
        { localDate: day("2026-12-14"), calories: 1000, proteinGrams: 50, foodName: "A" },
        { localDate: day("2026-12-16"), calories: 2000, proteinGrams: 100, foodName: "B" },
      ],
      [{ localDate: day("2026-12-14"), amountMl: 500 }],
    );
    expect(metrics.loggedDays).toBe(2);
    expect(metrics.averageCalories).toBe(2000);
    expect(metrics.totalProtein).toBe(200);
    expect(metrics.hydrationMl).toBe(500);
    expect(metrics.topFoods).toEqual([{ name: "A", count: 2 }, { name: "B", count: 1 }]);
  });

  it("reports no average and no hydration when nothing was logged", () => {
    const metrics = buildInsightMetrics([], []);
    expect(metrics).toMatchObject({ loggedDays: 0, averageCalories: null, totalProtein: null, hydrationMl: null, topFoods: [] });
  });
});
