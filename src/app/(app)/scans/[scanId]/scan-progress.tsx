"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, ImageIcon, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { formatDateTime } from "@/lib/utils";
import { useLocale, useT } from "@/lib/i18n/provider";
import { sourceLabel, statusLabel } from "@/lib/i18n/labels";
import { canRetryScan } from "@/lib/scans/status";

// The entry only appears once the analysis transaction commits, so a short poll is the only way
// to know. Matches the diary's "needs attention" cards, which refresh at the same cadence.
const POLL_MS = 2500;

type Props = {
  scanId: string;
  initialStatus: string;
  source: string;
  mediaId: string | null;
  scannedAt: string;
  timezone: string;
};

/**
 * The screen a submitted scan lands on. A scan owns no numbers — the diary entry written by the
 * analysis does — so this page only reports progress and hands over to `/diary/[entryId]` the
 * moment that entry exists. That keeps "scan, then details" from detouring through the diary list.
 */
export function ScanProgress({ scanId, initialStatus, source, mediaId, scannedAt, timezone }: Props) {
  const router = useRouter();
  const t = useT();
  const locale = useLocale();
  const [status, setStatus] = useState(initialStatus);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const processing = status === "PROCESSING";

  useEffect(() => {
    if (!processing) return;
    let stopped = false;
    async function poll() {
      try {
        const response = await fetch(`/api/scans/${scanId}`, { cache: "no-store" });
        if (!response.ok || stopped) return;
        const body = await response.json();
        if (stopped) return;
        const entryId: string | null | undefined = body.data?.entryId;
        if (entryId) { stopped = true; router.replace(`/diary/${entryId}`); return; }
        if (body.data?.status && body.data.status !== "PROCESSING") setStatus(body.data.status);
      } catch {
        // A dropped request is not a failed analysis: keep polling.
      }
    }
    const id = window.setInterval(() => { if (!stopped) void poll(); }, POLL_MS);
    return () => { stopped = true; window.clearInterval(id); };
  }, [processing, router, scanId]);

  async function act(action: "retry" | "cancel" | "delete") {
    setBusy(action); setError("");
    try {
      const response = action === "delete"
        ? await fetch(`/api/scans/${scanId}`, { method: "DELETE" })
        : await fetch(`/api/scans/${scanId}/${action}`, { method: "POST" });
      if (!response.ok) {
        setError(action === "retry" ? t("actions.cannotRetry") : action === "cancel" ? t("actions.noLongerProcessing") : t("actions.couldNotDelete"));
        return;
      }
      if (action === "delete") { router.replace("/diary"); return; }
      // A retry queues a fresh attempt, which the poll above picks up again.
      setStatus(action === "retry" ? "PROCESSING" : "CANCELLED");
    } catch {
      setError(action === "delete" ? t("actions.couldNotDelete") : t("actions.cannotRetry"));
    } finally { setBusy(""); }
  }

  const failed = status === "FAILED";
  // Same policy the retry endpoint enforces, so the button never offers a request that 409s.
  const retryable = canRetryScan(status);
  const title = processing ? t("diary.analyzing") : failed ? t("diary.failedTitle") : statusLabel(status, t);
  const copy = processing ? t("diary.analyzingCopy") : t("diary.failedCopy");
  return <>
    <div className="relative -mx-5 mb-5 h-56 overflow-hidden bg-gradient-to-br from-amber-500/20 to-zinc-900 sm:-mx-6 md:mx-0 md:h-72 md:rounded-2xl lg:h-80">
      {mediaId
        ? <img src={`/api/media/${mediaId}`} alt="" className="size-full object-cover" />
        : <div className="grid size-full place-items-center text-zinc-600"><ImageIcon className="size-10" /></div>}
      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-zinc-950/30" />
      <Link href="/diary" aria-label={t("diary.backToDiary")} className="absolute left-4 top-4 grid size-11 place-items-center rounded-full bg-zinc-950/75 text-zinc-200 backdrop-blur"><ArrowLeft className="size-5" /></Link>
      <div className="absolute inset-x-5 bottom-4 flex items-end justify-between gap-2">
        <div><Badge className="bg-zinc-950/70">{t("diary.fromScan", { source: sourceLabel(source, t) })}</Badge><p className="mt-2 text-[10px] text-zinc-400">{formatDateTime(scannedAt, timezone, locale)}</p></div>
        <Badge className="bg-zinc-950/70">{statusLabel(status, t)}</Badge>
      </div>
    </div>
    <h1 className="flex items-center gap-2 font-display text-3xl font-extrabold tracking-tight">
      {processing ? <Loader2 className="size-6 shrink-0 animate-spin text-amber-400" /> : failed ? <AlertTriangle className="size-6 shrink-0 text-red-400" /> : null}{title}
    </h1>
    <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">{copy}</p>
    <div className={`mt-4 flex max-w-2xl flex-wrap gap-2 rounded-2xl border p-3 ${failed ? "border-red-500/20 bg-red-500/10" : "border-zinc-800 bg-zinc-900"}`}>
      {processing
        ? <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => act("cancel")}>{busy === "cancel" && <Loader2 className="size-3 animate-spin" />}{t("actions.cancelAnalysis")}</Button>
        : retryable
          ? <Button size="sm" disabled={Boolean(busy)} onClick={() => act("retry")}>{busy === "retry" && <Loader2 className="size-3 animate-spin" />}{t("actions.retry")}</Button>
          : null}
      <Button size="sm" variant="ghost" disabled={Boolean(busy)} onClick={() => act("delete")} aria-label={t("actions.deleteScan")}><Trash2 className="size-4 text-red-400" /></Button>
    </div>
    {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 p-3 text-xs text-red-300">{error}</p>}
    <p className="mt-5 text-center text-[10px] leading-4 text-zinc-600"><Link href="/diary" className="underline">{t("diary.backToDiary")}</Link></p>
  </>;
}
