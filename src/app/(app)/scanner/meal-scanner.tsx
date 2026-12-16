"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Eye,
  Images,
  Loader2,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { ListGradeKcal } from "@/components/ui/nutri-score";
import { cn, formatNumber } from "@/lib/utils";
import { useLocale, useT } from "@/lib/i18n/provider";
import { archiveScan, createScan, deleteScan, getScan, retryScan, uploadImage } from "./scanner-utils";

const MAX_BYTES = 10 * 1024 * 1024;
const POLL_MS = 2500;

type Phase = "pending" | "uploading" | "processing" | "completed" | "failed";

type AlbumResult = {
  entryId: string | null;
  foodName: string | null;
  rating: string | null;
  calories: number | null;
  proteinGrams: number | null;
  carbsGrams: number | null;
  fatsGrams: number | null;
};

type AlbumItem = {
  id: string;
  file: File;
  preview: string;
  mediaId?: string;
  scanId?: string;
  phase: Phase;
  error?: string;
  result?: AlbumResult;
};

export function MealScanner({
  className,
  onBusyChange,
}: {
  className?: string;
  /** Quick scan locks the scanner tabs while its single upload is in flight. */
  onBusyChange?: (busy: boolean) => void;
}) {
  const router = useRouter();
  const t = useT();
  const locale = useLocale();

  const quickCameraRef = useRef<HTMLInputElement>(null);
  const batchCameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const [quick, setQuick] = useState<{ file: File; preview: string } | null>(null);
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickError, setQuickError] = useState("");
  const [error, setError] = useState("");
  const [items, setItems] = useState<AlbumItem[]>([]);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchStarted, setBatchStarted] = useState(false);
  const [deleting, setDeleting] = useState<Set<string>>(new Set());

  const previewUrls = useRef<Set<string>>(new Set());
  const itemsRef = useRef(items);
  const tRef = useRef(t);

  useEffect(() => { itemsRef.current = items; }, [items]);
  useEffect(() => { tRef.current = t; }, [t]);

  const quickPreview = quick?.preview ?? "";
  useEffect(() => () => { if (quickPreview) URL.revokeObjectURL(quickPreview); }, [quickPreview]);
  useEffect(() => () => {
    for (const url of previewUrls.current) URL.revokeObjectURL(url);
    previewUrls.current.clear();
  }, []);

  function pick(input: HTMLInputElement | null) {
    if (!input) return;
    // Clear the previous selection first, otherwise choosing the same file again fires no change.
    input.value = "";
    input.click();
  }

  function updateItem(id: string, patch: Partial<AlbumItem>) {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function uploadSingle(file: File, preview: string) {
    setQuick({ file, preview });
    setQuickBusy(true);
    setQuickError("");
    onBusyChange?.(true);
    try {
      const mediaId = await uploadImage(file, t);
      const scanId = await createScan({ source: "IMAGE", mediaId }, t);
      router.push(`/scans/${scanId}`);
    } catch (e) {
      setQuickError(e instanceof Error ? e.message : t("scanner.couldNotSubmit"));
    } finally {
      setQuickBusy(false);
      onBusyChange?.(false);
    }
  }

  function retryQuick() {
    if (quick) void uploadSingle(quick.file, quick.preview);
  }

  function clearQuick() {
    setQuick(null);
    setQuickError("");
  }

  function addToAlbum(files: File[]) {
    const next = files.map((file) => {
      const preview = URL.createObjectURL(file);
      previewUrls.current.add(preview);
      return { id: crypto.randomUUID(), file, preview, phase: "pending" as const };
    });
    setItems((prev) => [...prev, ...next]);
  }

  function handlePicked(files: File[], autoSingle: boolean) {
    setError("");
    if (!files.length) return;
    const valid = files.filter((file) => {
      if (file.size > MAX_BYTES) {
        setError(t("scanner.imageTooLarge"));
        return false;
      }
      return true;
    });
    if (!valid.length) return;
    if (autoSingle && files.length === 1 && valid.length === 1) {
      const file = valid[0];
      void uploadSingle(file, URL.createObjectURL(file));
      return;
    }
    addToAlbum(valid);
  }

  function onQuickCameraChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setQuickError("");
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setError(t("scanner.imageTooLarge"));
      return;
    }
    void uploadSingle(file, URL.createObjectURL(file));
  }

  function onBatchCameraChange(event: ChangeEvent<HTMLInputElement>) {
    handlePicked(Array.from(event.target.files ?? []), false);
  }

  function onGalleryChange(event: ChangeEvent<HTMLInputElement>) {
    handlePicked(Array.from(event.target.files ?? []), true);
  }

  async function processItem(item: AlbumItem) {
    updateItem(item.id, { phase: "uploading", error: undefined });
    try {
      const mediaId = item.mediaId ?? (await uploadImage(item.file, t));
      if (!itemsRef.current.some((current) => current.id === item.id)) return;
      updateItem(item.id, { mediaId });
      const scanId = item.scanId ?? (await createScan({ source: "IMAGE", mediaId }, t));
      if (!itemsRef.current.some((current) => current.id === item.id)) return;
      updateItem(item.id, { scanId, phase: "processing" });
    } catch (e) {
      updateItem(item.id, { phase: "failed", error: e instanceof Error ? e.message : t("scanner.albumUploadFailed") });
    }
  }

  async function startBatch() {
    const pending = itemsRef.current.filter((item) => item.phase === "pending");
    if (!pending.length) return;
    setError("");
    setBatchStarted(true);
    setBatchBusy(true);
    try {
      for (const item of pending) {
        if (!itemsRef.current.some((current) => current.id === item.id)) continue;
        const current = itemsRef.current.find((candidate) => candidate.id === item.id) ?? item;
        await processItem(current);
      }
    } finally {
      setBatchBusy(false);
    }
  }

  async function retryItem(item: AlbumItem) {
    if (item.scanId) {
      updateItem(item.id, { phase: "processing", error: undefined });
      try {
        await retryScan(item.scanId, t);
      } catch (e) {
        updateItem(item.id, { phase: "failed", error: e instanceof Error ? e.message : t("scanner.scanFailed") });
      }
      return;
    }
    await processItem(item);
  }

  async function removeItem(item: AlbumItem) {
    setError("");
    setDeleting((prev) => new Set(prev).add(item.id));
    try {
      if (item.scanId) await (item.phase === "completed" ? archiveScan(item.scanId, t) : deleteScan(item.scanId, t));
      previewUrls.current.delete(item.preview);
      URL.revokeObjectURL(item.preview);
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

  const processingKey = items
    .filter((item) => item.phase === "processing" && item.scanId)
    .map((item) => `${item.id}:${item.scanId}`)
    .join(",");

  useEffect(() => {
    if (!processingKey) return;
    let cancelled = false;
    async function poll() {
      const current = itemsRef.current.filter((item) => item.phase === "processing" && item.scanId);
      await Promise.allSettled(
        current.map(async (item) => {
          if (!item.scanId) return;
          try {
            const scan = await getScan(item.scanId, tRef.current);
            if (cancelled) return;
            if (scan.status === "COMPLETED") {
              const cur = scan.current;
              updateItem(item.id, {
                phase: "completed",
                error: undefined,
                result: {
                  entryId: scan.entryId ?? null,
                  foodName: cur?.foodName ?? item.file.name,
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

  const completedWithKcal = items.filter((item) => item.phase === "completed" && item.result?.calories != null);
  const totalKcal = completedWithKcal.reduce((sum, item) => sum + (item.result?.calories ?? 0), 0);
  const pendingCount = items.filter((item) => item.phase === "pending").length;
  // Once a batch has been submitted, the entry buttons stay hidden even after it finishes.
  const scanning = batchStarted;

  return (
    <div className={cn("space-y-4", className)}>
      <input
        ref={quickCameraRef}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        onChange={onQuickCameraChange}
        disabled={quickBusy}
      />
      <input
        ref={batchCameraRef}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        onChange={onBatchCameraChange}
      />
      <input
        ref={galleryRef}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={onGalleryChange}
      />

      {!scanning && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Button
              size="lg"
              className="h-auto min-h-14 px-3"
              disabled={quickBusy}
              onClick={() => pick(quickCameraRef.current)}
            >
              <Camera className="size-5" />
              <span>{t("scanner.mealQuickScan")}</span>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-auto min-h-14 px-3"
              disabled={quickBusy}
              onClick={() => pick(batchCameraRef.current)}
            >
              <Camera className="size-5" />
              <span>{t("scanner.mealBatchScan")}</span>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-auto min-h-14 px-3"
              disabled={quickBusy}
              onClick={() => pick(galleryRef.current)}
            >
              <Images className="size-5" />
              <span>{t("scanner.mealUploadPhotos")}</span>
            </Button>
          </div>
          <p className="text-center text-xs text-zinc-500">{t("scanner.formats")}</p>
        </>
      )}

      {quick && (
        <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
          <div className="relative">
            <img src={quick.preview} alt={t("scanner.selectedFood")} className="h-56 w-full object-cover sm:h-72" />
            <button
              type="button"
              onClick={clearQuick}
              disabled={quickBusy}
              className="absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-zinc-950/80 text-zinc-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/70 disabled:pointer-events-none disabled:opacity-50"
              aria-label={t("scanner.removeImage")}
            >
              <X className="size-4" />
            </button>
          </div>
          <div
            className={cn(
              "flex items-center gap-2 border-t border-zinc-800 px-3 py-2 text-xs font-semibold",
              quickBusy ? "text-cyan-300" : quickError ? "text-red-300" : "text-emerald-300",
            )}
            role="status"
            aria-live="polite"
          >
            {quickBusy ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {t("scanner.uploadingPhoto")}
              </>
            ) : quickError ? (
              <>
                <AlertCircle className="size-4" />
                {quickError}
              </>
            ) : (
              <>
                <CheckCircle2 className="size-4" />
                {t("scanner.photoReady")}
              </>
            )}
          </div>
          {quickError && !quickBusy && (
            <div className="border-t border-zinc-800 p-2">
              <Button className="w-full" variant="secondary" onClick={retryQuick}>
                <RefreshCw className="size-4" />
                {t("scanner.retryUpload")}
              </Button>
            </div>
          )}
        </div>
      )}

      {items.length > 0 && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/50">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-3 py-2.5">
            <div>
              <p className="text-sm font-bold">{t("scanner.albumTitle")}</p>
              <p className="text-xs text-zinc-500">{t("scanner.photoCount", { count: items.length })}</p>
            </div>
            {completedWithKcal.length > 0 && (
              <div className="text-right">
                <p className="text-[12px] uppercase tracking-wider text-faint">{t("scanner.albumTotalKcal")}</p>
                <p className="text-base font-semibold tabular-nums text-accent">
                  {formatNumber(totalKcal, 0, locale)} <span className="text-xs font-medium text-zinc-400">{t("common.kcal")}</span>
                </p>
              </div>
            )}
          </div>

          <ul className="divide-y divide-zinc-800/70">
            {items.map((item) => {
              const result = item.result;
              const isDeleting = deleting.has(item.id);
              const viewHref = result?.entryId ? `/diary/${result.entryId}` : item.scanId ? `/scans/${item.scanId}` : null;
              return (
                <li key={item.id} className="flex flex-wrap items-start gap-3 px-3 py-3">
                  <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-md border border-zinc-800 bg-zinc-900">
                    <img src={item.preview} alt="" className="size-full object-cover" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {result?.foodName || item.file.name}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5 text-xs">
                      {item.phase === "pending" && <span className="text-zinc-500">{t("scanner.albumWaiting")}</span>}
                      {item.phase === "uploading" && (
                        <span className="flex items-center gap-1 text-cyan-300">
                          <Loader2 className="size-3.5 animate-spin" />
                          {t("scanner.albumUploading")}
                        </span>
                      )}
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
                      {item.phase === "completed" && viewHref && (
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
                      {item.phase === "pending" ? (
                        <button
                          type="button"
                          onClick={() => void removeItem(item)}
                          disabled={isDeleting}
                          aria-label={t("scanner.removePhoto")}
                          title={t("scanner.removePhoto")}
                          className="grid size-8 place-items-center rounded-md text-faint transition-colors hover:bg-raised hover:text-red-300 disabled:opacity-40"
                        >
                          {isDeleting ? <Loader2 className="size-3.5 animate-spin" /> : <X className="size-3.5" />}
                        </button>
                      ) : (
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
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {!scanning && (
            <div className="flex flex-wrap gap-2 border-t border-zinc-800 px-3 py-2.5">
              <Button variant="outline" size="sm" disabled={quickBusy} onClick={() => pick(batchCameraRef.current)}>
                <Camera className="size-4" />
                {t("scanner.scanMore")}
              </Button>
              <Button
                size="sm"
                className="ml-auto"
                disabled={batchBusy || pendingCount === 0}
                onClick={() => void startBatch()}
              >
                {batchBusy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                {t("scanner.startBatch")}
              </Button>
            </div>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-md border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
