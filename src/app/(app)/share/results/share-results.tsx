"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, ImageIcon, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { ListGradeKcal } from "@/components/ui/nutri-score";
import { formatNumber } from "@/lib/utils";
import { useLocale, useT } from "@/lib/i18n/provider";
import { archiveScan, deleteScan, getScan, retryScan } from "@/app/(app)/scanner/scanner-utils";

const POLL_MS = 2500;

type Phase = "processing" | "completed" | "failed";

type Result = {
  entryId: string | null;
  foodName: string;
  rating: string | null;
  calories: number | null;
  proteinGrams: number | null;
  carbsGrams: number | null;
  fatsGrams: number | null;
};

type Item = {
  id: string;
  mediaId: string | null;
  phase: Phase;
  result?: Result;
  error?: string;
};

export type InitialSharedScan = { id: string; status: string; mediaId: string | null };

export function ShareResults({
  initialScans,
  failedCount,
}: {
  initialScans: InitialSharedScan[];
  failedCount: number;
}) {
  const t = useT();
  const locale = useLocale();
  const [items, setItems] = useState<Item[]>(() =>
    initialScans.map((scan) => ({
      id: scan.id,
      mediaId: scan.mediaId,
      phase: scan.status === "FAILED" || scan.status === "CANCELLED" ? "failed" : "processing",
      error: scan.status === "FAILED" || scan.status === "CANCELLED" ? t("scanner.albumFailed") : undefined,
    })),
  );
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<Set<string>>(new Set());

  const itemsRef = useRef(items);
  const tRef = useRef(t);

  useEffect(() => { itemsRef.current = items; }, [items]);
  useEffect(() => { tRef.current = t; }, [t]);

  function updateItem(id: string, patch: Partial<Item>) {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  const processingKey = items
    .filter((item) => item.phase === "processing")
    .map((item) => item.id)
    .join(",");

  useEffect(() => {
    if (!processingKey) return;
    let cancelled = false;
    async function poll() {
      const current = itemsRef.current.filter((item) => item.phase === "processing");
      await Promise.allSettled(
        current.map(async (item) => {
          try {
            const scan = await getScan(item.id, tRef.current);
            if (cancelled) return;
            if (scan.status === "COMPLETED") {
              const cur = scan.current;
              updateItem(item.id, {
                phase: "completed",
                error: undefined,
                result: {
                  entryId: scan.entryId ?? null,
                  foodName: cur?.foodName ?? "",
                  rating: cur?.rating ?? null,
                  calories: cur?.calories ?? null,
                  proteinGrams: cur?.proteinGrams ?? null,
                  carbsGrams: cur?.carbsGrams ?? null,
                  fatsGrams: cur?.fatsGrams ?? null,
                },
              });
            } else if (scan.status === "FAILED" || scan.status === "CANCELLED") {
              updateItem(item.id, {
                phase: "failed",
                error: scan.failureCode || tRef.current("scanner.scanFailed"),
              });
            }
          } catch {
            // Transient poll failure: keep the item processing and try again on the next tick.
          }
        }),
      );
    }
    void poll();
    const timer = setInterval(() => { void poll(); }, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [processingKey]);

  async function retryItem(item: Item) {
    setError("");
    updateItem(item.id, { phase: "processing", error: undefined });
    try {
      await retryScan(item.id, t);
    } catch (e) {
      updateItem(item.id, { phase: "failed", error: e instanceof Error ? e.message : t("scanner.scanFailed") });
    }
  }

  async function removeItem(item: Item) {
    setError("");
    setDeleting((prev) => new Set(prev).add(item.id));
    try {
      if (item.phase === "completed") await archiveScan(item.id, t);
      else await deleteScan(item.id, t);
      setItems((prev) => prev.filter((candidate) => candidate.id !== item.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : t("actions.couldNotDelete"));
    } finally {
      setDeleting((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  }

  const completedWithKcal = items.filter((item) => item.phase === "completed" && item.result?.calories != null);
  const totalKcal = completedWithKcal.reduce((sum, item) => sum + (item.result?.calories ?? 0), 0);

  return (
    <div className="space-y-4">
      {failedCount > 0 && (
        <p role="alert" className="rounded-md border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
          {t("share.uploadFailed", { count: failedCount })}
        </p>
      )}

      {items.length > 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/50">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-3 py-2.5">
            <p className="text-xs text-zinc-500">{t("scanner.photoCount", { count: items.length })}</p>
            {completedWithKcal.length > 0 && (
              <div className="text-right">
                <p className="text-[12px] uppercase tracking-wider text-faint">{t("scanner.albumTotalKcal")}</p>
                <p className="text-base font-semibold tabular-nums text-accent">
                  {formatNumber(totalKcal, 0, locale)}{" "}
                  <span className="text-xs font-medium text-zinc-400">{t("common.kcal")}</span>
                </p>
              </div>
            )}
          </div>

          <ul className="divide-y divide-zinc-800/70">
            {items.map((item) => {
              const result = item.result;
              const isDeleting = deleting.has(item.id);
              const viewHref = result?.entryId ? `/diary/${result.entryId}` : `/scans/${item.id}`;
              return (
                <li key={item.id} className="flex flex-wrap items-start gap-3 px-3 py-3">
                  <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-md border border-zinc-800 bg-zinc-900">
                    {item.mediaId ? (
                      <img src={`/api/media/${item.mediaId}`} alt="" className="size-full object-cover" />
                    ) : (
                      <ImageIcon className="size-5 text-zinc-600" aria-hidden />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    {result?.foodName && (
                      <p className="truncate text-sm font-semibold text-ink">{result.foodName}</p>
                    )}
                    <div className="mt-1 flex items-center gap-1.5 text-xs">
                      {item.phase === "processing" && (
                        <span className="flex items-center gap-1 text-cyan-300">
                          <Loader2 className="size-3.5 animate-spin" />
                          {t("scanner.albumProcessing")}
                        </span>
                      )}
                      {item.phase === "completed" && (
                        <span className="flex items-center gap-1 text-emerald-300">
                          <CheckCircle2 className="size-3.5" />
                          {t("scanner.albumCompleted")}
                        </span>
                      )}
                      {item.phase === "failed" && (
                        <span className="flex items-center gap-1 text-red-300">
                          <AlertCircle className="size-3.5" />
                          {item.error || t("scanner.albumFailed")}
                        </span>
                      )}
                    </div>
                    {item.phase === "completed" && result && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge>P {formatNumber(result.proteinGrams, 1, locale)}{t("common.grams")}</Badge>
                        <Badge>C {formatNumber(result.carbsGrams, 1, locale)}{t("common.grams")}</Badge>
                        <Badge>F {formatNumber(result.fatsGrams, 1, locale)}{t("common.grams")}</Badge>
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {item.phase === "completed" && result && (
                      <ListGradeKcal rating={result.rating} calories={result.calories} locale={locale} unit={t("common.kcal")} />
                    )}
                    <div className="flex shrink-0 items-center gap-1">
                      {item.phase === "completed" && (
                        <Link
                          href={viewHref}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-hairline bg-raised px-2.5 text-xs font-semibold text-ink hover:border-accent/40"
                        >
                          <Eye className="size-3.5" aria-hidden />
                          {t("scanner.viewResult")}
                        </Link>
                      )}
                      {item.phase === "failed" && (
                        <button
                          type="button"
                          onClick={() => void retryItem(item)}
                          disabled={isDeleting}
                          aria-label={t("scanner.retryScan")}
                          title={t("scanner.retryScan")}
                          className="grid size-8 place-items-center rounded-md text-faint transition-colors hover:bg-raised hover:text-accent disabled:opacity-40"
                        >
                          <RefreshCw className="size-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void removeItem(item)}
                        disabled={isDeleting}
                        aria-label={item.phase === "completed" ? t("actions.archiveScan") : t("scanner.deleteScan")}
                        title={item.phase === "completed" ? t("actions.archiveScan") : t("scanner.deleteScan")}
                        className="grid size-8 place-items-center rounded-md text-faint transition-colors hover:bg-raised hover:text-red-300 disabled:opacity-40"
                      >
                        {isDeleting ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="rounded-2xl border border-zinc-800 bg-zinc-950/50 p-4 text-sm text-zinc-400">
          {t("share.noPhotos")}
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-md border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href="/diary">{t("share.viewDiary")}</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/scanner">{t("share.scanMore")}</Link>
        </Button>
      </div>
    </div>
  );
}
