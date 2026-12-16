import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOCALE,
  isPublicLocalizedPath,
  localizedHref,
  negotiateLocale,
  normalizeLocale,
  splitLocalePrefix,
  toLocale,
} from "@/lib/i18n/config";
import en from "@/lib/i18n/dictionaries/en";
import zhTW from "@/lib/i18n/dictionaries/zh-TW";
import { createTranslator, interpolate } from "@/lib/i18n/t";
import { buildScanPrompt, PROMPT_VERSION } from "@/lib/ai/prompt";

describe("locale normalisation", () => {
  it("maps English variants to en", () => {
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("en-US")).toBe("en");
    expect(normalizeLocale("en-GB")).toBe("en");
    expect(normalizeLocale("EN_us")).toBe("en");
  });

  it("maps Traditional Chinese variants to zh-TW", () => {
    expect(normalizeLocale("zh-TW")).toBe("zh-TW");
    expect(normalizeLocale("zh-HK")).toBe("zh-TW");
    expect(normalizeLocale("zh-MO")).toBe("zh-TW");
    expect(normalizeLocale("zh-Hant")).toBe("zh-TW");
    expect(normalizeLocale("zh-Hant-HK")).toBe("zh-TW");
  });

  it("rejects Simplified Chinese and unknown tags", () => {
    // We only ship Traditional Chinese, so a Simplified preference falls back to en
    // rather than showing the wrong script.
    expect(normalizeLocale("zh-CN")).toBeNull();
    expect(normalizeLocale("zh-Hans")).toBeNull();
    expect(normalizeLocale("zh")).toBeNull();
    expect(normalizeLocale("fr-FR")).toBeNull();
    expect(normalizeLocale("")).toBeNull();
    expect(normalizeLocale(null)).toBeNull();
  });

  it("coerces legacy stored values", () => {
    expect(toLocale("en-US")).toBe("en");
    expect(toLocale("zz")).toBe(DEFAULT_LOCALE);
  });
});

describe("Accept-Language negotiation", () => {
  it("falls back to the default when the header is absent or unusable", () => {
    expect(negotiateLocale(null)).toBe(DEFAULT_LOCALE);
    expect(negotiateLocale("")).toBe(DEFAULT_LOCALE);
    expect(negotiateLocale("fr-FR,de;q=0.8")).toBe(DEFAULT_LOCALE);
    expect(negotiateLocale("*")).toBe(DEFAULT_LOCALE);
  });

  it("honours q-value ordering", () => {
    expect(negotiateLocale("en;q=0.4,zh-TW;q=0.9")).toBe("zh-TW");
    expect(negotiateLocale("zh-TW;q=0.2,en;q=0.7")).toBe("en");
  });

  it("skips unsupported tags and keeps looking", () => {
    expect(negotiateLocale("fr-FR,zh-HK;q=0.9,en;q=0.5")).toBe("zh-TW");
    expect(negotiateLocale("zh-CN,en;q=0.6")).toBe("en");
  });

  it("ignores tags with q=0", () => {
    expect(negotiateLocale("zh-TW;q=0,en;q=0.1")).toBe("en");
  });
});

describe("locale prefix policy", () => {
  it("only prefixes the public marketing paths", () => {
    expect(isPublicLocalizedPath("/")).toBe(true);
    expect(isPublicLocalizedPath("/privacy")).toBe(true);
    expect(isPublicLocalizedPath("/terms")).toBe(true);
    expect(isPublicLocalizedPath("/privacy/")).toBe(true);

    // App routes, the offline shell and existing share links must keep their current
    // URLs. The landing page is the sign-in screen, so it stays on `/` + locale prefix.
    expect(isPublicLocalizedPath("/home")).toBe(false);
    expect(isPublicLocalizedPath("/account")).toBe(false);
    expect(isPublicLocalizedPath("/onboarding")).toBe(false);
    expect(isPublicLocalizedPath("/offline")).toBe(false);
    expect(isPublicLocalizedPath("/shared/abc")).toBe(false);
  });

  it("builds prefixed public hrefs and leaves app hrefs alone", () => {
    expect(localizedHref("/", "en")).toBe("/en");
    expect(localizedHref("/", "zh-TW")).toBe("/zh-TW");
    expect(localizedHref("/privacy", "zh-TW")).toBe("/zh-TW/privacy");
    expect(localizedHref("/privacy/", "en")).toBe("/en/privacy");
    expect(localizedHref("/terms?x=1", "zh-TW")).toBe("/zh-TW/terms?x=1");

    expect(localizedHref("/home", "zh-TW")).toBe("/home");
    expect(localizedHref("/scans?bookmarked=true", "zh-TW")).toBe("/scans?bookmarked=true");
    expect(localizedHref("/shared/token", "zh-TW")).toBe("/shared/token");
  });

  it("replaces an existing prefix instead of stacking it", () => {
    expect(localizedHref("/en/privacy", "zh-TW")).toBe("/zh-TW/privacy");
    expect(localizedHref("/en", "zh-TW")).toBe("/zh-TW");
  });

  it("splits canonical prefixes only", () => {
    expect(splitLocalePrefix("/zh-TW/privacy")).toEqual({ locale: "zh-TW", rest: "/privacy" });
    expect(splitLocalePrefix("/en")).toEqual({ locale: "en", rest: "/" });
    expect(splitLocalePrefix("/en/privacy")).toEqual({ locale: "en", rest: "/privacy" });

    // Non-canonical casing is not treated as prefixed, so the proxy canonicalises it.
    expect(splitLocalePrefix("/EN/privacy")).toEqual({ locale: null, rest: "/EN/privacy" });
    expect(splitLocalePrefix("/zh-tw/privacy")).toEqual({ locale: null, rest: "/zh-tw/privacy" });
    expect(splitLocalePrefix("/home")).toEqual({ locale: null, rest: "/home" });
  });
});

describe("translator", () => {
  it("interpolates named parameters", () => {
    expect(interpolate("{a} of {b}", { a: 1, b: 2 })).toBe("1 of 2");
    expect(interpolate("{missing} kept", {})).toBe("{missing} kept");
  });

  it("resolves nested keys and plurals per locale", () => {
    const tEn = createTranslator("en", en);
    const tZh = createTranslator("zh-TW", zhTW);

    expect(tEn("nav.home")).toBe("Home");
    expect(tZh("nav.home")).toBe("首頁");
    expect(tEn("account.activeSessions", { count: 1 })).toBe("1 active session");
    expect(tEn("account.activeSessions", { count: 2 })).toBe("2 active sessions");
    // Chinese has a single plural category, so the same template is used for every count.
    expect(new Intl.PluralRules("zh-TW").select(1)).toBe("other");
    expect(tZh("account.activeSessions", { count: 1 })).toBe("1 個使用中的工作階段");
    expect(tZh("account.activeSessions", { count: 5 })).toBe("5 個使用中的工作階段");
    expect(tEn("home.remainingKcal", { amount: 120 })).toBe("120 kcal remaining");
  });
});

// Type checking guarantees key parity, but this catches accidental value drift such as
// a mistranslated placeholder that would silently break interpolation.
function flatten(node: unknown, prefix = ""): Record<string, string> {
  if (typeof node === "string") return { [prefix]: node };
  if (!node || typeof node !== "object") return {};
  return Object.entries(node as Record<string, unknown>).reduce<Record<string, string>>(
    (acc, [key, value]) => ({ ...acc, ...flatten(value, prefix ? `${prefix}.${key}` : key) }),
    {},
  );
}

function placeholders(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

describe("AI prompt localization", () => {
  const base = { goal: "GENERAL_HEALTH", diet: "OMNIVORE", allergies: [] as string[] };

  it("instructs the model to answer in the account language", () => {
    expect(buildScanPrompt({ ...base, language: "zh-TW" })).toContain("Traditional Chinese (Taiwan, Traditional script)");
    expect(buildScanPrompt({ ...base, language: "en" })).toContain("in English");
  });

  it("keeps label-derived text verbatim so allergen matching still works", () => {
    const prompt = buildScanPrompt({ ...base, allergies: ["peanut"], language: "zh-TW" });
    expect(prompt).toContain("verbatim");
    expect(prompt).toContain("E621");
    expect(prompt).toContain("allergens to avoid=peanut");
    // The ingredient/brand fields must never be listed as translatable.
    expect(prompt).toContain('"brand", "ingredients[].text"');
  });

  it("bumps the prompt version so stored scans stay attributable", () => {
    expect(PROMPT_VERSION).toBe("scan-structured-v9");
  });

  it("sends every clarification to the model as an authoritative correction", () => {
    const prompt = buildScanPrompt({ ...base, language: "en", clarifications: ["I didn't eat the bread", "Only half the rice"] });
    expect(prompt).toContain("User corrections (authoritative; override what the image appears to show):");
    expect(prompt).toContain("- I didn't eat the bread");
    expect(prompt).toContain("- Only half the rice");
    expect(prompt).toContain("Re-estimate the serving and every nutrient");
  });

  it("omits the correction block when there is nothing to correct", () => {
    expect(buildScanPrompt({ ...base, language: "en", clarifications: [] })).not.toContain("User corrections");
    expect(buildScanPrompt({ ...base, language: "en" })).not.toContain("User corrections");
  });

  it("feeds the Open Food Facts record to the model and asks for a localized name", () => {
    const prompt = buildScanPrompt({
      ...base,
      language: "zh-TW",
      offProduct: {
        barcode: "12345678",
        foodName: "Chocolate Chip Cookies",
        brand: "BrandCo",
        servingDescription: "1 cookie (25 g)",
        servingGrams: 25,
        basis: "PER_SERVING",
        calories: 120,
        proteinGrams: 1.5,
        carbsGrams: 17,
        fatsGrams: 6,
        fiberGrams: 0.5,
        sugarGrams: 9,
        sodiumMg: 80,
        ingredientsText: "wheat flour, sugar",
        ingredients: ["wheat flour", "sugar"],
        offAllergens: ["wheat"],
        additives: ["E322"],
      },
    });
    expect(prompt).toContain("Open Food Facts record");
    expect(prompt).toContain("Product name: Chocolate Chip Cookies");
    expect(prompt).toContain("Brand: BrandCo");
    expect(prompt).toContain("calories=120");
    expect(prompt).toContain("Traditional Chinese (Taiwan, Traditional script)");
    expect(prompt).toContain("natural, accurate name for this packaged product");
    expect(prompt).toContain("wheat flour, sugar");
    expect(prompt).toContain('"ingredients[].localizedName"');
    expect(prompt).toContain("one ingredient entry for every ingredient listed in the record");
    expect(prompt).toContain("Allergens (Open Food Facts tags): wheat");
  });

  it("lets clarifications override the Open Food Facts record", () => {
    const prompt = buildScanPrompt({
      ...base,
      language: "en",
      clarifications: ["I ate half the cookie"],
      offProduct: {
        barcode: "12345678",
        foodName: "Chocolate Chip Cookies",
        brand: "BrandCo",
        servingDescription: "1 cookie (25 g)",
        servingGrams: 25,
        basis: "PER_SERVING",
        calories: 120,
        proteinGrams: 1.5,
        carbsGrams: 17,
        fatsGrams: 6,
        fiberGrams: 0.5,
        sugarGrams: 9,
        sodiumMg: 80,
        ingredientsText: "wheat flour, sugar",
        ingredients: ["wheat flour", "sugar"],
        offAllergens: ["wheat"],
        additives: [],
      },
    });
    expect(prompt).toContain("override what the image or Open Food Facts record appears to show");
    expect(prompt).toContain("overriding the Open Food Facts record where they conflict");
    expect(prompt).toContain("- I ate half the cookie");
  });

  // The model used to answer `null` for any nutrient not printed on the package, so a photo of a
  // bottle front produced a diary entry with no calories or macros at all. The prompt must ask for
  // a number in every core nutrient and must not invite `null` there.
  it("asks for a number in every core nutrient instead of null", () => {
    const prompt = buildScanPrompt({ ...base, language: "en" });
    const core = ["calories", "proteinGrams", "carbsGrams", "fatsGrams", "fiberGrams", "sugarGrams", "sodiumMg"];
    for (const field of core) {
      expect(prompt).toContain(`"${field}": number`);
      expect(prompt).not.toContain(`"${field}": number|null`);
    }
    expect(prompt).toContain("Never return null for these seven fields");
    // Zero must stay meaningful, not a fallback for "I do not know".
    expect(prompt).toContain("never as a stand-in");
  });
});

describe("dictionary parity", () => {
  const flatEn = flatten(en);
  const flatZh = flatten(zhTW);

  it("has identical key sets", () => {
    expect(Object.keys(flatZh).sort()).toEqual(Object.keys(flatEn).sort());
  });

  it("uses the same interpolation placeholders in every locale", () => {
    for (const [key, value] of Object.entries(flatEn)) {
      expect(placeholders(flatZh[key] ?? ""), `placeholders differ for "${key}"`).toEqual(placeholders(value));
    }
  });

  it("has no empty translations", () => {
    for (const [key, value] of Object.entries(flatZh)) {
      expect(value.trim(), `empty translation for "${key}"`).not.toBe("");
    }
  });
});
