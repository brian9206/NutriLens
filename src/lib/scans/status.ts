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
