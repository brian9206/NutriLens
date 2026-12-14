"use client";

import { useRef, type ChangeEvent } from "react";
import {
  Camera,
  CheckCircle2,
  Images,
  Loader2,
  ScanText,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label, Progress } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";

type Props = {
  mode: "IMAGE" | "LABEL_OCR";
  file: File | null;
  preview: string;
  ocr: string;
  ocrConfidence: number | null;
  ocrProgress: number | null;
  busy: string;
  onSelect: (file: File | null) => void;
  onClear: () => void;
  onOcr: () => void;
  setOcr: (text: string) => void;
};

export function ImageInput(p: Props) {
  const t = useT();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const disabled = Boolean(p.busy);
  // Two inputs on purpose: `capture="environment"` sends mobile browsers straight into the camera
  // and hides the photo library, so the gallery button needs its own input without that attribute.
  function pick(input: HTMLInputElement | null) {
    if (!input) return;
    // Clear the previous selection first, otherwise choosing the same file again fires no change.
    input.value = "";
    input.click();
  }
  const onFileChange = (e: ChangeEvent<HTMLInputElement>) =>
    p.onSelect(e.target.files?.[0] ?? null);
  return (
    <div
      className={cn(
        "space-y-4",
        p.mode === "LABEL_OCR" &&
          p.file &&
          "md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:items-start md:gap-4 md:space-y-0",
      )}
    >
      <input
        ref={cameraRef}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        onChange={onFileChange}
        disabled={disabled}
      />
      <input
        ref={galleryRef}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={onFileChange}
        disabled={disabled}
      />

      <div className="space-y-3">
        {p.preview ? (
          <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
            <div className="relative">
              <img
                src={p.preview}
                alt={t("scanner.selectedFood")}
                className={cn(
                  "w-full",
                  p.mode === "LABEL_OCR"
                    ? "max-h-[420px] min-h-48 object-contain"
                    : "h-56 object-cover sm:h-72",
                )}
              />
              <button
                type="button"
                onClick={p.onClear}
                disabled={disabled}
                className="absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-zinc-950/80 text-zinc-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/70 disabled:pointer-events-none disabled:opacity-50"
                aria-label={t("scanner.removeImage")}
              >
                <X className="size-4" />
              </button>
            </div>
            <div
              className={cn(
                "flex items-center gap-2 border-t border-zinc-800 px-3 py-2 text-xs font-semibold",
                p.mode === "IMAGE" && p.busy === "submit"
                  ? "text-cyan-300"
                  : "text-emerald-300",
              )}
              role="status"
              aria-live="polite"
            >
              {p.mode === "IMAGE" && p.busy === "submit" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
              {p.mode === "IMAGE" && p.busy === "submit"
                ? t("scanner.uploadingPhoto")
                : t("scanner.photoReady")}
            </div>
          </div>
        ) : (
          <div>
            <div className="grid grid-cols-2 gap-3">
              <Button
                size="lg"
                className="h-auto min-h-14 px-3"
                disabled={disabled}
                onClick={() => pick(cameraRef.current)}
              >
                <Camera className="size-5" />
                <span>{t("scanner.takePhoto")}</span>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-auto min-h-14 px-3"
                disabled={disabled}
                onClick={() => pick(galleryRef.current)}
              >
                <Images className="size-5" />
                <span>{t("scanner.uploadPhoto")}</span>
              </Button>
            </div>
            <p className="mt-5 text-center text-xs text-zinc-500">
              {t("scanner.formats")}
            </p>
          </div>
        )}

        {p.preview && (
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              disabled={disabled}
              onClick={() => pick(cameraRef.current)}
            >
              <Camera className="size-4" />
              {t("scanner.retakePhoto")}
            </Button>
            <Button
              variant="outline"
              disabled={disabled}
              onClick={() => pick(galleryRef.current)}
            >
              <Images className="size-4" />
              {t("scanner.chooseDifferent")}
            </Button>
          </div>
        )}
      </div>

      {p.mode === "LABEL_OCR" && p.file && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/50 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-bold">{t("scanner.labelOcr")}</p>
              <p className="mt-1 text-xs leading-5 text-zinc-500">
                {t("scanner.editMistakes")}
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={disabled}
              onClick={p.onOcr}
            >
              {p.busy === "ocr" ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <ScanText className="size-3" />
              )}
              {p.busy === "ocr"
                ? t("scanner.readingLabel", {
                    percent: Math.round((p.ocrProgress ?? 0) * 100),
                  })
                : t("scanner.readLabel")}
            </Button>
          </div>
          {p.ocrProgress !== null && (
            <div className="mt-4" role="status" aria-live="polite">
              <Progress value={p.ocrProgress * 100} />
              <p className="mt-2 text-xs text-cyan-300">
                {t("scanner.readingLabel", {
                  percent: Math.round(p.ocrProgress * 100),
                })}
              </p>
            </div>
          )}
          {p.ocr && (
            <div className="mt-4">
              <Label htmlFor="scanner-ocr-text">
                {t("scanner.labelText", {
                  percent: Math.round(p.ocrConfidence ?? 0),
                })}
              </Label>
              <Textarea
                id="scanner-ocr-text"
                value={p.ocr}
                onChange={(e) => p.setOcr(e.target.value)}
                rows={7}
                disabled={disabled}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
