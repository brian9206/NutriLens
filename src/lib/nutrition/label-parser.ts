/**
 * Deterministic nutrition-panel parser for `LABEL_OCR` scans.
 *
 * The OCR pass already produced the printed label text, so a packaged product does not need a
 * vision model to read numbers that are literally written on the package. This module extracts
 * those numbers with rules, which removes a whole class of AI calls.
 *
 * Rules that keep this safe:
 * - Only text printed on the label is used; the model stays the fallback for anything the parser
 *   cannot read confidently (`parseNutritionLabel` returns `null`).
 * - Unreadable or implausible values become `null`, never `0`, matching the project rule that
 *   missing nutrients must never be coerced to zero.
 * - No rating, tags, summary or alternatives are invented here; the caller supplies localized
 *   dictionary copy and provenance `LABEL_OCR`.
 */

// Bump when the extraction rules change: the value is persisted on the scan row.
export const LABEL_PARSER_VERSION = "label-parser-v1";

export type ParsedLabel = {
  foodName: string;
  servingDescription: string;
  servingGrams: number | null;
  basis: "PER_SERVING" | "PER_100G";
  calories: number | null;
  proteinGrams: number | null;
  carbsGrams: number | null;
  fatsGrams: number | null;
  fiberGrams: number | null;
  sugarGrams: number | null;
  sodiumMg: number | null;
  micronutrients: { name: string; amount: number | null; unit: "mg" | "mcg" | "g"; percentDailyValue: number | null }[];
  confidence: number;
};

type UnitKind = "kcal" | "kj" | "g" | "mg" | "mcg" | "ml";

const UNIT_TABLE: Record<string, { kind: UnitKind; factor: number }> = {
  kcal: { kind: "kcal", factor: 1 },
  "千卡": { kind: "kcal", factor: 1 },
  "大卡": { kind: "kcal", factor: 1 },
  kj: { kind: "kj", factor: 1 },
  "千焦": { kind: "kj", factor: 1 },
  g: { kind: "g", factor: 1 },
  "公克": { kind: "g", factor: 1 },
  "克": { kind: "g", factor: 1 },
  kg: { kind: "g", factor: 1000 },
  "公斤": { kind: "g", factor: 1000 },
  mg: { kind: "mg", factor: 1 },
  "毫克": { kind: "mg", factor: 1 },
  mcg: { kind: "mcg", factor: 1 },
  "µg": { kind: "mcg", factor: 1 },
  "μg": { kind: "mcg", factor: 1 },
  "微克": { kind: "mcg", factor: 1 },
  ml: { kind: "ml", factor: 1 },
  "毫升": { kind: "ml", factor: 1 },
};

const UNIT_KEYS = Object.keys(UNIT_TABLE).sort((a, b) => b.length - a.length);
const UNIT_PATTERN = UNIT_KEYS.map((unit) => unit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
// A unit must not be followed by another letter, so "12 granola" never matches the "g" of "granola".
const NUMBER_UNIT = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})(?![\\p{L}\\d])`, "giu");
const BARE_NUMBER = /\d+(?:\.\d+)?/g;

const PER_100G = /(?:per\s*|\/\s*|每\s*)100\s*(?:g|ml|公克|克|毫升)/i;
const SERVING_SIZE_LABEL = /(?:serving\s*size|每一份量|每份|每\s*份)/i;
const ENERGY_LABEL = /(?:energy|calories|熱量|能量|カロリー)/i;
const ENERGY_NOISE = /from\s*fat|from\s*saturates|來自脂肪|來自飽和/i;
const SATURATED_NOISE = /saturat|trans\s*fat|mono\s*unsat|poly\s*unsat|飽和|反式/i;

// Multi-character CJK fragments only: a product called "黑糖糕" must not be rejected.
const NAME_BLOCKLIST =
  /(?:nutrition|nutritional|facts|information|per\s*100|per\s*serving|serving|amount|energy|calories|protein|carbohydrate|sugars?|fat|fib(?:er|re)|sodium|salt|ingredients?|allergen|contains|storage|best\s*before|營養|標示|成分|熱量|蛋白質|脂肪|碳水化合物|膳食纖維|鈉含量|每份|過敏原|保存)/i;

type NumberWithUnit = { value: number; unit: UnitKind; rawUnit: string; rawValue: string; index: number };

function normalizeText(raw: string) {
  return raw
    .normalize("NFKC")
    .replace(/[\u00a0\u2007\u202f\u2009\u200b]/g, " ")
    .replace(/\u2044/g, "/")
    .replace(/(\d+)\s+(\d+)\/(\d+)(?!\d)/g, (_match, whole: string, numerator: string, denominator: string) =>
      String(Number(whole) + Number(numerator) / Number(denominator)),
    )
    .replace(/(?<![\d.])(\d+)\/(\d+)(?!\d)/g, (_match, numerator: string, denominator: string) =>
      String(Math.round((Number(numerator) / Number(denominator)) * 1000) / 1000),
    )
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
    .replace(/(\d),(\d)/g, "$1.$2");
}

function numbersIn(line: string): NumberWithUnit[] {
  const found: NumberWithUnit[] = [];
  for (const match of line.matchAll(NUMBER_UNIT)) {
    const table = UNIT_TABLE[match[2]] ?? UNIT_TABLE[match[2].toLowerCase()];
    if (!table) continue;
    found.push({
      value: Number(match[1]) * table.factor,
      unit: table.kind,
      rawUnit: match[2],
      rawValue: match[1],
      index: match.index ?? 0,
    });
  }
  return found;
}

/** First unit-bearing number that appears at or after `from`, converted by `convert`. */
function valueAfter(line: string, from: number, convert: (value: NumberWithUnit) => number | null) {
  for (const candidate of numbersIn(line)) {
    if (candidate.index < from) continue;
    const converted = convert(candidate);
    if (converted !== null && Number.isFinite(converted)) return converted;
  }
  return null;
}

const asGrams = (value: NumberWithUnit) =>
  value.unit === "g" ? value.value : value.unit === "mg" ? value.value / 1000 : null;

const asMilligrams = (value: NumberWithUnit) =>
  value.unit === "mg" ? value.value : value.unit === "g" ? value.value * 1000 : value.unit === "mcg" ? value.value / 1000 : null;

const asSaltMilligrams = (value: NumberWithUnit) => (value.unit === "g" ? (value.value * 1000) / 2.5 : null);

function findField(
  lines: string[],
  label: RegExp,
  convert: (value: NumberWithUnit) => number | null,
  noise?: RegExp,
) {
  const matcher = new RegExp(label.source, "gi");
  for (const line of lines) {
    for (const hit of line.matchAll(matcher)) {
      const index = hit.index ?? 0;
      // Reject "Saturated Fat 3 g" when the total-fat field is being read.
      if (noise && noise.test(line.slice(Math.max(0, index - 24), index + 16))) continue;
      const value = valueAfter(line, index + hit[0].length - 1, convert);
      if (value !== null) return value;
    }
  }
  return null;
}

function findEnergy(lines: string[]) {
  for (const line of lines) {
    const hit = ENERGY_LABEL.exec(line);
    if (!hit) continue;
    if (ENERGY_NOISE.test(line)) continue;
    const from = (hit.index ?? 0) + hit[0].length - 1;
    const kcal = valueAfter(line, from, (value) => (value.unit === "kcal" ? value.value : null));
    if (kcal !== null) return kcal;
    const kilojoules = valueAfter(line, from, (value) => (value.unit === "kj" ? value.value : null));
    if (kilojoules !== null) return Math.round(kilojoules / 4.184);
    // US panels print "Calories 190" with no unit at all.
    const bare = line.slice(from).match(BARE_NUMBER);
    if (bare) return Number(bare[0]);
  }
  return null;
}

function findServingSize(lines: string[]): { grams: number; description: string } | null {
  for (const line of lines) {
    const hit = SERVING_SIZE_LABEL.exec(line);
    if (!hit) continue;
    const start = (hit.index ?? 0) + hit[0].length;
    const snippet = line.slice(start, start + 40);
    // 1 ml counts as 1 g for the serving estimate; the printable description keeps the real unit.
    const grams = valueAfter(snippet, 0, (value) => (value.unit === "g" || value.unit === "ml" ? value.value : null));
    if (grams === null) continue;
    const unitMatch = numbersIn(snippet).find((candidate) => candidate.unit === "g" || candidate.unit === "ml");
    const unitLabel = unitMatch?.unit === "ml" ? "ml" : "g";
    return { grams, description: `${unitMatch?.rawValue ?? grams} ${unitLabel}` };
  }
  return null;
}

function pickName(lines: string[]) {
  for (const line of lines.slice(0, 8)) {
    const candidate = line.replace(/\s+/g, " ").trim();
    if (candidate.length < 2 || candidate.length > 60) continue;
    if (NAME_BLOCKLIST.test(candidate)) continue;
    const letters = (candidate.match(/[A-Za-z]/g) ?? []).length + (candidate.match(/[\u4e00-\u9fff]/g) ?? []).length;
    if (letters < 2) continue;
    return candidate;
  }
  return null;
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}

/** Returns the value only when it is physically plausible for the basis; otherwise null. */
function gate(value: number | null, max: number) {
  if (value === null || !Number.isFinite(value) || value < 0 || value > max) return null;
  return round(value);
}

export function parseNutritionLabel(ocrText: string, ocrConfidence?: number | null): ParsedLabel | null {
  // Low-confidence OCR hurts a deterministic parser far more than a vision model.
  if (typeof ocrConfidence === "number" && Number.isFinite(ocrConfidence) && ocrConfidence < 60) return null;

  const text = normalizeText(ocrText ?? "");
  const lines = text
    .split("\n")
    .map((line) => line.replace(/^[•·\-–—*]+\s*/, "").trim())
    .filter(Boolean);
  if (lines.length === 0) return null;

  const foodName = pickName(lines);
  if (!foodName) return null;

  const basis: ParsedLabel["basis"] = PER_100G.test(text) ? "PER_100G" : "PER_SERVING";
  const serving = findServingSize(lines);

  const calories = findEnergy(lines);
  const protein = findField(lines, /(?:protein|蛋白質)/, asGrams);
  const carbs = findField(lines, /(?:total\s+carbohydrate|carbohydrates?|碳水化合物|醣類)/, asGrams);
  const fats = findField(lines, /(?:total\s+fat|fat|脂肪)/, asGrams, SATURATED_NOISE);
  const fiber = findField(lines, /(?:dietary\s+fib(?:er|re)|fib(?:er|re)|膳食纖維|纖維)/, asGrams);
  const sugar = findField(lines, /(?:of\s+which\s+sugars?|total\s+sugars?|sugars?|糖類?)/, asGrams);
  const sodiumDirect = findField(lines, /(?:sodium|鈉)/, asMilligrams);
  const sodiumFromSalt = sodiumDirect === null ? findField(lines, /(?:salt|食鹽|鹽)/, asSaltMilligrams) : null;

  // Limits depend on whether the numbers describe a serving or a 100 g reference amount.
  const per100 = basis === "PER_100G";
  const macroMax = per100 ? 100 : 200;
  const macroSumMax = per100 ? 105 : 520;

  let proteinGrams = gate(protein, macroMax);
  let carbsGrams = gate(carbs, macroMax);
  let fatsGrams = gate(fats, macroMax);
  if (
    proteinGrams !== null &&
    carbsGrams !== null &&
    fatsGrams !== null &&
    proteinGrams + carbsGrams + fatsGrams > macroSumMax
  ) {
    // Macros cannot outweigh the food itself: the row was mis-read, so drop all three.
    proteinGrams = null;
    carbsGrams = null;
    fatsGrams = null;
  }

  const caloriesValue = gate(calories, per100 ? 900 : 5000);
  const fiberRaw = gate(fiber, macroMax);
  const sugarRaw = gate(sugar, macroMax);
  const sugarGrams = sugarRaw !== null && carbsGrams !== null && sugarRaw > carbsGrams ? null : sugarRaw;
  const fiberGrams = fiberRaw !== null && carbsGrams !== null && fiberRaw > carbsGrams ? null : fiberRaw;
  const sodiumMg = gate(sodiumDirect ?? sodiumFromSalt, 30000);

  const core = [caloriesValue, proteinGrams, carbsGrams, fatsGrams].filter((value) => value !== null).length;
  if (core < 2) return null;

  const confidence = Math.min(
    1,
    Math.round(((core / 4) * 0.7 + (Math.min(100, Math.max(0, ocrConfidence ?? 70)) / 100) * 0.3) * 1000) / 1000,
  );

  return {
    foodName,
    servingDescription: per100 ? "100 g" : serving?.description ?? "1 serving",
    servingGrams: serving?.grams ?? null,
    basis,
    calories: caloriesValue,
    proteinGrams,
    carbsGrams,
    fatsGrams,
    fiberGrams,
    sugarGrams,
    sodiumMg,
    micronutrients: [],
    confidence,
  };
}

