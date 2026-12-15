"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { formatDateTime } from "@/lib/utils";
import { useLocale, useT } from "@/lib/i18n/provider";
import { statusLabel } from "@/lib/i18n/labels";
import type { AttentionScanDto } from "@/lib/diary/types";

/**
 * Scans that have no diary entry yet. They cannot be listed as food because they produced no
 * nutrition, but they must stay visible so a failure can be retried instead of silently lost.
 */
export function AttentionCards({ scans, timezone }: { scans: AttentionScanDto[]; timezone: string }) {
  const router = useRouter();
  const t = useT();
  const locale = useLocale();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const processing = scans.some((scan) => scan.status === "PROCESSING");
  useEffect(() => {
    // The entry is written by the analysis transaction, so a refresh swaps this card for the food.
    if (!processing) return;
    const id = window.setInterval(() => router.refresh(), 2500);
    return () => window.clearInterval(id);
  }, [processing, router]);

  async function act(scanId: string, action: "retry" | "cancel" | "delete") {
    setBusy(`${action}-${scanId}`); setError("");
    const response = action === "delete"
      ? await fetch(`/api/scans/${scanId}`, { method: "DELETE" })
      : await fetch(`/api/scans/${scanId}/${action}`, { method: "POST" });
    if (response.ok) router.refresh();
    else setError(action === "retry" ? t("actions.cannotRetry") : action === "cancel" ? t("actions.noLongerProcessing") : t("actions.couldNotDelete"));
    setBusy("");
  }

  if (!scans.length) return null;
  return <section className="mt-5 space-y-2">
    <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-subtle">{t("diary.attentionTitle")}</h2>
    <div className="grid gap-2 xl:grid-cols-2">
    {scans.map((scan) => {
      const failed = scan.status === "FAILED";
      return <div key={scan.id} className={`rounded-lg border p-3 ${failed ? "border-red-500/20 bg-red-500/10" : "border-recovery/25 bg-recovery/10"}`}>
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-md border border-hairline bg-canvas/50">
            {scan.mediaId ? <img src={`/api/media/${scan.mediaId}?thumb=1`} alt="" className="size-full object-cover" /> : failed ? <AlertTriangle className="size-5 text-red-300" /> : <Sparkles className="size-5 text-recovery" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className={`flex items-center gap-2 text-sm font-semibold ${failed ? "text-red-200" : "text-recovery"}`}>
              {!failed && <Loader2 className="size-3 animate-spin" />}{failed ? t("diary.failedTitle") : t("diary.analyzing")}
            </p>
            <p className={`mt-1 text-xs ${failed ? "text-red-300" : "text-recovery/80"}`}>{failed ? t("diary.failedCopy") : t("diary.analyzingCopy")}</p>
            <p className="mt-1 font-mono text-[10px] tabular-nums text-faint">{formatDateTime(scan.scannedAt, timezone, locale)}</p>
          </div>
          <Badge className="shrink-0">{statusLabel(scan.status, t)}</Badge>
        </div>
        <div className="mt-3 flex gap-2">
          {failed
            ? <Button size="sm" disabled={busy === `retry-${scan.id}`} onClick={() => act(scan.id, "retry")}>{busy === `retry-${scan.id}` && <Loader2 className="size-3 animate-spin" />}{t("actions.retry")}</Button>
            : <Button size="sm" variant="outline" disabled={busy === `cancel-${scan.id}`} onClick={() => act(scan.id, "cancel")}>{t("actions.cancelAnalysis")}</Button>}
          <Button size="sm" variant="ghost" disabled={busy === `delete-${scan.id}`} onClick={() => act(scan.id, "delete")} aria-label={t("actions.deleteScan")}><Trash2 className="size-4 text-red-400" /></Button>
        </div>
      </div>;
    })}
    </div>
    {error && <p role="alert" className="rounded-md border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">{error}</p>}
  </section>;
}
