/** One re-estimate carries at most this many notes; the prompt must stay bounded. */
export const MAX_CLARIFICATIONS = 10;

/** How many characters the clarification box may hold in total. */
export const MAX_CLARIFICATION_LENGTH = 2000;

/**
 * The box holds every note the user wants applied, one per line, so deleting a line drops that
 * correction from the next run. Blank lines are ignored and the list is capped.
 */
export function parseClarifications(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, MAX_CLARIFICATIONS);
}
