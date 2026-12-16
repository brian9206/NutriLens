import "server-only";
import { env } from "@/lib/env";

type OffProduct = {
  code?: string;
  product_name?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  ingredients_text?: string;
  allergens_tags?: string[];
  additives_tags?: string[];
  image_front_url?: string;
  nutriments?: Record<string, number | string | undefined>;
};

function num(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export async function fetchBarcodeProduct(barcode: string) {
  const fields = "code,product_name,brands,serving_size,serving_quantity,ingredients_text,allergens_tags,additives_tags,image_front_url,nutriments";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${fields}`, {
      headers: { "User-Agent": env.OPEN_FOOD_FACTS_USER_AGENT },
      signal: controller.signal,
      cache: "no-store",
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error("Product lookup unavailable");
    const body = await response.json() as { status?: number; product?: OffProduct };
    if (body.status === 0 || !body.product) return null;
    const p = body.product;
    const n = p.nutriments ?? {};
    const hasServing = Boolean(num(n["energy-kcal_serving"]) !== null && p.serving_size);
    const basis = hasServing ? "PER_SERVING" : "PER_100G";
    const suffix = hasServing ? "serving" : "100g";
    return {
      barcode,
      source: "OPEN_FOOD_FACTS",
      foodName: p.product_name?.trim() || `Product ${barcode}`,
      brand: p.brands || null,
      servingDescription: hasServing ? p.serving_size || "1 serving" : "100 g",
      servingGrams: num(p.serving_quantity),
      basis,
      calories: num(n[`energy-kcal_${suffix}`]),
      proteinGrams: num(n[`proteins_${suffix}`]),
      carbsGrams: num(n[`carbohydrates_${suffix}`]),
      fatsGrams: num(n[`fat_${suffix}`]),
      fiberGrams: num(n[`fiber_${suffix}`]),
      sugarGrams: num(n[`sugars_${suffix}`]),
      sodiumMg: num(n[`sodium_${suffix}`]) === null ? null : (num(n[`sodium_${suffix}`]) as number) * 1000,
      ingredientsText: p.ingredients_text || null,
      ingredients: (p.ingredients_text || "").split(/,|;/).map((s) => s.trim()).filter(Boolean).slice(0, 100),
      offAllergens: (p.allergens_tags || []).map((tag) => tag.replace(/^[a-z]{2}:/, "").replace(/-/g, " ")),
      additives: (p.additives_tags || []).map((tag) => tag.replace(/^[a-z]{2}:/, "").toUpperCase()),
      imageUrl: p.image_front_url || null,
      attribution: "Open Food Facts contributors",
    };
  } finally {
    clearTimeout(timer);
  }
}
