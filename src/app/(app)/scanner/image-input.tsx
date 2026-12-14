"use client";

import { useRef, type ChangeEvent } from "react";
import { Camera, Images, Loader2, ScanText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";

type Props = {
  mode: "IMAGE" | "LABEL_OCR"; file: File | null; preview: string; ocr: string; ocrConfidence: number | null;
  ocrProgress: number | null; busy: string; onSelect: (file: File | null) => void; onClear: () => void;
  onOcr: () => void; setOcr: (text: string) => void;
};

export function ImageInput(p: Props) {
  const t = useT();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  // Two inputs on purpose: `capture="environment"` sends mobile browsers straight into the camera
  // and hides the photo library, so the gallery button needs its own input without that attribute.
  function pick(input: HTMLInputElement | null) {
    if (!input) return;
    // Clear the previous selection first, otherwise choosing the same file again fires no change.
    input.value = "";
    input.click();
  }
  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => p.onSelect(e.target.files?.[0] ?? null);
  return <div className="mt-4">
    <input ref={cameraRef} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={onFileChange} />
    <input ref={galleryRef} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={onFileChange} />
    <div className={cn("grid gap-2", p.mode === "LABEL_OCR" && "md:grid-cols-2 md:items-start md:gap-4")}>
      <div>
        {p.preview ? <div className="relative overflow-hidden rounded-2xl border border-zinc-800"><img src={p.preview} alt={t("scanner.selectedFood")} className="aspect-[4/3] w-full object-cover md:aspect-[16/10] lg:aspect-[2/1]" /><button type="button" onClick={p.onClear} className="absolute right-2 top-2 grid size-11 place-items-center rounded-full bg-zinc-950/80 text-zinc-300" aria-label={t("scanner.removeImage")}><X className="size-4" /></button></div>
          : <button type="button" onClick={() => pick(cameraRef.current)} className="grid aspect-[4/3] w-full place-items-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-900 md:aspect-[16/10] lg:aspect-[2/1]"><span className="text-center"><Camera className="mx-auto mb-2 size-8 text-amber-400" /><span className="text-sm font-semibold text-zinc-200">{t("scanner.takePhoto")}</span><span className="mt-1 block text-xs text-zinc-500">{t("scanner.formats")}</span></span></button>}
        <Button variant="outline" className="mt-2 w-full" onClick={() => pick(galleryRef.current)}><Images className="size-4" />{p.file ? t("scanner.chooseDifferent") : t("scanner.chooseGallery")}</Button>
      </div>
      {p.mode === "LABEL_OCR" && p.file && <div className="mt-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 md:mt-0">
        <div className="flex items-center justify-between gap-3"><div><p className="text-sm font-bold">{t("scanner.labelOcr")}</p><p className="text-xs text-zinc-500">{t("scanner.editMistakes")}</p></div><Button size="sm" variant="secondary" disabled={Boolean(p.busy)} onClick={p.onOcr}>{p.busy === "ocr" ? <Loader2 className="size-3 animate-spin" /> : <ScanText className="size-3" />}{t("scanner.read")}</Button></div>
        {p.ocrProgress !== null && <p className="mt-3 text-xs text-cyan-300">{t("scanner.readingLabel", { percent: Math.round(p.ocrProgress * 100) })}</p>}
        {p.ocr && <><Label className="mt-4">{t("scanner.reviewedLabel", { percent: Math.round(p.ocrConfidence ?? 0) })}</Label><Textarea value={p.ocr} onChange={(e) => p.setOcr(e.target.value)} rows={7} /></>}
      </div>}
    </div>
  </div>;
}
