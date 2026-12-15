/**
 * Retry/cancel policy for scans.
 *
 * Kept in one pure module so the detail-page buttons and the Route Handlers cannot drift: a
 * button must only appear for a state the API accepts, and the API must accept every state the
 * UI offers. No `server-only` marker so both sides and the unit tests can import it.
 */
export const RETRYABLE_SCAN_STATUSES = ["FAILED", "CANCELLED"] as const;

export type RetryableScanStatus = (typeof RETRYABLE_SCAN_STATUSES)[number];

/** A scan can be retried only when the previous attempt produced no nutrition record. */
export function canRetryScan(status: string): boolean {
  return (RETRYABLE_SCAN_STATUSES as readonly string[]).includes(status);
}

/** Only in-flight work can be cancelled; anything else is already terminal. */
export function canCancelScan(status: string): boolean {
  return status === "PROCESSING";
}

/**
 * Clarifying re-runs the model, so it only applies to a completed result the model itself
 * produced. Barcode and label-parser results would lose their printed/database values.
 */
export function canClarifyScan(status: string, provenance?: string | null): boolean {
  return status === "COMPLETED" && provenance === "AI_ESTIMATE";
}
