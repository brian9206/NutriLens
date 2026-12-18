export const NUTRI_SCORE_GRADES = ["A+", "A", "B", "C", "D", "E"] as const;

export type OverallGrade = (typeof NUTRI_SCORE_GRADES)[number];

const GRADE_INDEX = new Map<string, number>(
  NUTRI_SCORE_GRADES.map((grade, index) => [grade, index]),
);

export function overallNutriScore(
  ratings: Iterable<string | null | undefined>,
): OverallGrade | null {
  let total = 0;
  let count = 0;
  for (const rating of ratings) {
    if (!rating) continue;
    const index = GRADE_INDEX.get(rating.trim().toUpperCase());
    if (index === undefined) continue;
    total += index;
    count += 1;
  }
  if (count === 0) return null;
  return NUTRI_SCORE_GRADES[Math.round(total / count)];
}
