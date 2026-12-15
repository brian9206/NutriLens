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
 * Clarifying re-runs the model, so it applies to a completed result the model itself produced.
 * Barcode and label-parser results would lose their printed/database values. An already running
 * re-analysis (status `PROCESSING` with a version) may be retried: attempt fencing makes the
 * superseded job's writes no-ops, and a job whose request died would otherwise be stuck forever.
 */
export function canClarifyScan(status: string, provenance?: string | null, currentVersion = 0): boolean {
  if (status === "PROCESSING") return currentVersion > 0;
  return status === "COMPLETED" && provenance === "AI_ESTIMATE";
}
