/**
 * Plain DTO shapes shared by the diary queries (server) and the diary components (client).
 * Kept out of `queries.ts` because that module is `server-only`.
 */
export type DiaryEntryDto = {
  id: string;
  scanId: string | null;
  consumedAt: string;
  localDate: string;
  meal: string;
  servingQuantity: number | null;
  consumedGrams: number | null;
  foodName: string;
  servingDescription: string;
  calories: number | null;
  proteinGrams: number | null;
  carbsGrams: number | null;
  fatsGrams: number | null;
  fiberGrams: number | null;
  sugarGrams: number | null;
  sodiumMg: number | null;
  /** AI-generated nutri-score grade from the scan version, if any. */
  rating: string | null;
  version: number;
  /** True once the entry has been edited in the diary (the stored version moved past 1). */
  edited: boolean;
  mediaId: string | null;
  source: string | null;
  scanStatus: string | null;
  bookmarked: boolean;
  archived: boolean;
};

/** A scan that has no diary entry yet: still processing, or failed. */
export type AttentionScanDto = {
  id: string;
  status: string;
  source: string;
  mediaId: string | null;
  scannedAt: string;
  failureCode: string | null;
};

export type WaterEntryDto = {
  id: string;
  amountMl: number;
  consumedAt: string;
};

export type DiaryTotals = {
  calories: number | null;
  proteinGrams: number | null;
  carbsGrams: number | null;
  fatsGrams: number | null;
  fiberGrams: number | null;
  sugarGrams: number | null;
  sodiumMg: number | null;
};

export type DiaryTarget = {
  id: string;
  effectiveDate: string;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  hydrationMl: number;
} | null;
