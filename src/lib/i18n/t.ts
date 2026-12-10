import type { Dictionary } from "./dictionaries/en";
import type { Locale } from "./config";

export type TranslateParams = Record<string, string | number>;
export type PluralEntry = { one: string; other: string };

// Recursively derives every dot-path key from the English dictionary, so `t()`
// autocompletes and rejects typos at compile time. Plural entries are addressed by
// their parent key (e.g. "account.activeSessions") and selected via `params.count`.
type NodeKeyPaths<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K
    : T[K] extends PluralEntry
      ? K
      : `${K}.${NodeKeyPaths<T[K]>}`;
}[keyof T & string];

export type TranslationKey = NodeKeyPaths<Dictionary>;
export type Translator = (key: TranslationKey, params?: TranslateParams) => string;

function lookup(dictionary: unknown, key: string): unknown {
  return key
    .split(".")
    .reduce<unknown>(
      (node, part) =>
        node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined,
      dictionary,
    );
}

export function interpolate(template: string, params?: TranslateParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

/**
 * Builds a translator bound to one locale + dictionary pair.
 * Chinese has a single plural category (`other`), so `Intl.PluralRules` does the right
 * thing for zh-TW without locale-specific branching here.
 */
export function createTranslator(locale: Locale, dictionary: Dictionary): Translator {
  const plural = new Intl.PluralRules(locale);
  return (key, params) => {
    const node = lookup(dictionary, key);
    let template: string | undefined;
    if (typeof node === "string") {
      template = node;
    } else if (node && typeof node === "object") {
      const forms = node as Partial<Record<Intl.LDMLPluralRule, string>>;
      const count = params?.count;
      template = (count === undefined ? undefined : forms[plural.select(Number(count))]) ?? forms.other;
    }
    if (template === undefined) {
      // Dictionary parity is enforced by the type system, so this only fires if a key
      // is added at runtime. Never throw in a render path; fall back to the key itself.
      if (process.env.NODE_ENV !== "production") {
        console.warn(`[i18n] missing translation "${key}" for locale "${locale}"`);
      }
      return key;
    }
    return interpolate(template, params);
  };
}
