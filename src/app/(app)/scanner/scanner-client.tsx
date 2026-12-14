"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, FileText, Loader2, ScanBarcode, ScanText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";
import { createScan, runOcr, uploadImage } from "./scanner-utils";
import { BarcodeScanner } from "./barcode-scanner";
import { ImageInput } from "./image-input";

type Mode = "IMAGE" | "LABEL_OCR" | "TEXT" | "BARCODE";

export function ScannerClient() {
  const router = useRouter();
  const t = useT();
  const tabs = [
    { id: "IMAGE" as const, label: t("scanner.tabMeal"), icon: Camera },
    { id: "LABEL_OCR" as const, label: t("scanner.tabLabel"), icon: ScanText },
    { id: "BARCODE" as const, label: t("scanner.tabBarcode"), icon: ScanBarcode },
    { id: "TEXT" as const, label: t("scanner.tabText"), icon: FileText },
  ];
  const [mode, setMode] = useState<Mode>("IMAGE");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [text, setText] = useState("");
  const [ocr, setOcr] = useState("");
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [barcode, setBarcode] = useState("");
  const [productName, setProductName] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  function selectFile(next: File | null) {
    setError(""); setOcr(""); setOcrConfidence(null);
    if (!next) return;
    if (next.size > 10 * 1024 * 1024) { setError(t("scanner.imageTooLarge")); return; }
    setFile(next); if (preview) URL.revokeObjectURL(preview); setPreview(URL.createObjectURL(next));
  }
  async function recognize() {
    if (!file) return;
    setBusy("ocr"); setError(""); setOcrProgress(0);
    try {
      const result = await runOcr(file, setOcrProgress);
      if (!result.text) throw new Error(t("scanner.noLabelText"));
      setOcr(result.text); setOcrConfidence(result.confidence);
    } catch (e) { setError(e instanceof Error ? e.message : t("scanner.ocrFailed")); }
    finally { setBusy(""); setOcrProgress(null); }
  }
  async function lookupBarcode(code: string) {
    setBusy("barcode"); setError(""); setBarcode(code);
    try {
      const response = await fetch(`/api/products/barcode/${code}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message || t("scanner.lookupFailed"));
      setProductName(`${body.data.foodName}${body.data.brand ? ` · ${body.data.brand}` : ""}`);
    } catch (e) { setProductName(""); setError(e instanceof Error ? e.message : t("scanner.lookupFailed")); }
    finally { setBusy(""); }
  }
  async function submit() {
    setBusy("submit"); setError("");
    try {
      // The analysis writes the diary entry itself, so hand over to the scan screen: it reports
      // progress and swaps in the entry's detail page as soon as the entry exists. The diary list
      // is never in between.
      let scanId: string;
      if (mode === "TEXT") scanId = await createScan({ source: "TEXT", textInput: text }, t);
      else if (mode === "BARCODE") scanId = await createScan({ source: "BARCODE", barcode }, t);
      else {
        if (!file) throw new Error(t("scanner.choosePhotoFirst"));
        if (mode === "LABEL_OCR" && !ocr) throw new Error(t("scanner.reviewLabelFirst"));
        const mediaId = await uploadImage(file, t);
        scanId = await createScan({ source: mode, mediaId, ocrText: mode === "LABEL_OCR" ? ocr : undefined, ocrConfidence: ocrConfidence ?? undefined }, t);
      }
      router.push(`/scans/${scanId}`);
    } catch (e) { setError(e instanceof Error ? e.message : t("scanner.couldNotSubmit")); }
    finally { setBusy(""); }
  }
  const canSubmit = mode === "TEXT" ? text.trim().length >= 2 : mode === "BARCODE" ? Boolean(barcode) : Boolean(file) && (mode !== "LABEL_OCR" || Boolean(ocr));

  return <div className="mt-6 lg:max-w-4xl">
    <div role="tablist" aria-label={t("scanner.scanInput")} className="grid grid-cols-4 gap-1 rounded-2xl bg-zinc-900 p-1">{tabs.map(({ id, label, icon: Icon }) => <button key={id} role="tab" aria-selected={mode === id} onClick={() => { setMode(id); setError(""); }} className={cn("flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-bold sm:text-xs", mode === id ? "bg-zinc-800 text-amber-300" : "text-zinc-500")}><Icon className="size-4" />{label}</button>)}</div>
    {(mode === "IMAGE" || mode === "LABEL_OCR") && <ImageInput {...{ mode, file, preview, ocr, ocrConfidence, ocrProgress, busy, setOcr }} onSelect={selectFile} onClear={() => { setFile(null); setPreview(""); setOcr(""); }} onOcr={recognize} />}
    {mode === "BARCODE" && <div className="mt-4"><BarcodeScanner onDetected={lookupBarcode} />{busy === "barcode" && <p className="mt-3 flex items-center gap-2 text-sm text-cyan-300"><Loader2 className="size-4 animate-spin" />{t("scanner.lookingUp")}</p>}{productName && <div className="mt-3 rounded-xl bg-amber-500/10 p-3"><p className="text-sm font-bold text-amber-200">{productName}</p><p className="mt-1 text-xs text-amber-500">{t("scanner.openFoodFactsNote")}</p></div>}</div>}
    {mode === "TEXT" && <div className="mt-4"><Label htmlFor="food-text">{t("scanner.describeLabel")}</Label><Textarea id="food-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={6} placeholder={t("scanner.describePlaceholder")} /><p className="mt-1 text-right text-[10px] text-zinc-500">{text.length}/2000</p></div>}
    {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
    <Button className="mt-5 w-full sm:w-auto sm:min-w-56" size="lg" disabled={!canSubmit || Boolean(busy)} onClick={submit}>{busy === "submit" ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}{busy === "submit" ? t("scanner.uploading") : t("scanner.analyzeFood")}</Button>
  </div>;
}
