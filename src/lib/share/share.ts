export const MAX_SHARE_FILES = 10;

/** Pulls the shared photos out of a share-target form, capping the batch and counting the excess. */
export function collectShareFiles(form: FormData, max = MAX_SHARE_FILES) {
  const files: File[] = [];
  let extra = 0;
  for (const entry of form.getAll("photos")) {
    if (!(entry instanceof File) || entry.size === 0) continue;
    if (files.length >= max) {
      extra++;
      continue;
    }
    files.push(entry);
  }
  return { files, extra };
}

export function shareResultsLocation(ids: string[], failed: number) {
  const params = new URLSearchParams();
  if (ids.length) params.set("ids", ids.join(","));
  if (failed > 0) params.set("failed", String(failed));
  const query = params.toString();
  return query ? `/share/results?${query}` : "/share/results";
}

export function parseSharedScanIds(raw: string | string[] | undefined) {
  const values = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const ids = values.flatMap((value) => value.split(",")).map((value) => value.trim()).filter(Boolean);
  return [...new Set(ids)].slice(0, MAX_SHARE_FILES);
}

export function parseFailedCount(raw: string | string[] | undefined) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const count = Number(value);
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
}
