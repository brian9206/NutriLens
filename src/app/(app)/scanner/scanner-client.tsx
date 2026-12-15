"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { Camera, FileText, Loader2, RefreshCw, ScanBarcode, ScanText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";
import { createScan, runOcr, uploadImage } from "./scanner-utils";
import { BarcodeScanner } from "./barcode-scanner";
import { ImageInput } from "./image-input";

type Mode = "IMAGE" | "LABEL_OCR" | "TEXT" | "BARCODE";

const modeInfo = {
  IMAGE: { title: "scanner.modeMealTitle", hint: "scanner.modeMealHint", action: "scanner.analyzeMeal" },
  LABEL_OCR: { title: "scanner.modeLabelTitle", hint: "scanner.modeLabelHint", action: "scanner.analyzeLabel" },
  BARCODE: { title: "scanner.modeBarcodeTitle", hint: "scanner.modeBarcodeHint", action: "scanner.analyzeProduct" },
  TEXT: { title: "scanner.modeTextTitle", hint: "scanner.modeTextHint", action: "scanner.analyzeText" },
} as const;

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
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lookupRef = useRef<AbortController | null>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => () => { lookupRef.current?.abort(); }, []);

  function changeMode(next: Mode) {
    if (next === mode) return;
    lookupRef.current?.abort();
    lookupRef.current = null;
    setMode(next);
    setError("");
    if (busy === "barcode") setBusy("");
    if (next === "BARCODE") {
      setBarcode("");
      setProductName("");
    }
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    changeMode(tabs[next].id);
    tabRefs.current[next]?.focus();
  }

  function selectFile(next: File | null) {
    setError("");
    if (!next) return;
    if (next.size > 10 * 1024 * 1024) {
      setFile(null);
      setPreview("");
      setError(t("scanner.imageTooLarge"));
      return;
    }
    setOcr("");
    setOcrConfidence(null);
    setFile(next);
    setPreview(URL.createObjectURL(next));
    // Meal photos need no review step: choosing the photo is the confirmation to analyze it.
    // Label photos still run OCR explicitly, then wait for the user to confirm the edited text.
    if (mode === "IMAGE") void uploadMealPhoto(next);
  }

  function clearFile() {
    setFile(null); setPreview(""); setOcr(""); setOcrConfidence(null); setOcrProgress(null); setError("");
  }

  async function uploadMealPhoto(photo: File) {
    setBusy("submit"); setError("");
    try {
      const mediaId = await uploadImage(photo, t);
      const scanId = await createScan({ source: "IMAGE", mediaId }, t);
      router.push(`/scans/${scanId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("scanner.couldNotSubmit"));
    } finally {
      setBusy("");
    }
  }

  function retryPhoto() {
    if (file) void uploadMealPhoto(file);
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
    lookupRef.current?.abort();
    const controller = new AbortController();
    lookupRef.current = controller;
    setBusy("barcode"); setError(""); setBarcode(code); setProductName("");
    try {
      const response = await fetch(`/api/products/barcode/${code}`, { signal: controller.signal });
      const body = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) throw new Error(body.error?.message || t("scanner.lookupFailed"));
      setProductName(`${body.data.foodName}${body.data.brand ? ` · ${body.data.brand}` : ""}`);
    } catch (e) {
      if (controller.signal.aborted) return;
      setProductName(""); setError(e instanceof Error ? e.message : t("scanner.lookupFailed"));
    } finally {
      if (lookupRef.current === controller) {
        lookupRef.current = null;
        setBusy("");
      }
    }
  }

  function resetBarcode() {
    lookupRef.current?.abort();
    lookupRef.current = null;
    setBarcode(""); setProductName(""); setError(""); setBusy("");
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
        if (mode === "LABEL_OCR" && !ocr) throw new Error(t("scanner.labelTextFirst"));
        const mediaId = await uploadImage(file, t);
        scanId = await createScan({ source: mode, mediaId, ocrText: mode === "LABEL_OCR" ? ocr : undefined, ocrConfidence: ocrConfidence ?? undefined }, t);
      }
      router.push(`/scans/${scanId}`);
    } catch (e) { setError(e instanceof Error ? e.message : t("scanner.couldNotSubmit")); }
    finally { setBusy(""); }
  }
  const canSubmit = mode === "TEXT" ? text.trim().length >= 2 : mode === "BARCODE" ? Boolean(barcode && productName) : mode === "LABEL_OCR" ? Boolean(file && ocr) : false;
  const info = modeInfo[mode];
  const busyLabel = mode === "IMAGE" || mode === "LABEL_OCR" ? t("scanner.uploadingPhoto") : t("scanner.startingAnalysis");
  const tabsLocked = busy === "ocr" || busy === "submit";

  return <div className="mt-6 lg:max-w-4xl">
    <div role="tablist" aria-label={t("scanner.scanInput")} className="grid grid-cols-4 gap-1 rounded-lg border border-hairline bg-panel p-1">
      {tabs.map(({ id, label, icon: Icon }, index) => <button
        key={id}
        ref={(node) => { tabRefs.current[index] = node; }}
        type="button"
        role="tab"
        id={`scanner-tab-${id.toLowerCase()}`}
        aria-controls="scanner-panel"
        aria-selected={mode === id}
        tabIndex={mode === id ? 0 : -1}
        disabled={tabsLocked}
        onKeyDown={(event) => onTabKeyDown(event, index)}
        onClick={() => changeMode(id)}
        className={cn("flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-md px-1 font-mono text-[10px] uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:pointer-events-none disabled:opacity-50", mode === id ? "bg-raised text-accent" : "text-subtle hover:text-ink")}
      ><Icon className="size-4" aria-hidden />{label}</button>)}
    </div>

    <section id="scanner-panel" role="tabpanel" aria-labelledby={`scanner-tab-${mode.toLowerCase()}`} aria-busy={Boolean(busy)} tabIndex={0} className="mt-3 rounded-lg border border-hairline bg-panel p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:p-5">
      <h2 className="font-display text-lg font-bold">{t(info.title)}</h2>
      <p className="mt-1 text-sm leading-6 text-subtle">{t(info.hint)}</p>

      <div className="mt-4">
        {(mode === "IMAGE" || mode === "LABEL_OCR") && <ImageInput {...{ mode, file, preview, ocr, ocrConfidence, ocrProgress, busy, setOcr }} onSelect={selectFile} onClear={clearFile} onOcr={recognize} />}

        {mode === "BARCODE" && <BarcodeScanner onDetected={lookupBarcode} busy={Boolean(busy)} productName={productName} onScanAnother={resetBarcode} />}

        {mode === "TEXT" && <div>
          <Label htmlFor="food-text">{t("scanner.describeLabel")}</Label>
          <Textarea id="food-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={6} placeholder={t("scanner.describePlaceholder")} disabled={busy === "submit"} />
          <p className="mt-1 text-right font-mono text-[10px] tabular-nums text-faint">{text.length}/2000</p>
        </div>}
      </div>
    </section>

    {error && <p role="alert" className="mt-3 rounded-md border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

    {mode === "IMAGE"
      ? error && file && !busy && <Button className="mt-5 w-full" size="lg" onClick={retryPhoto}><RefreshCw className="size-4" />{t("scanner.retryUpload")}</Button>
      : <Button className="mt-5 w-full" size="lg" disabled={!canSubmit || Boolean(busy)} aria-busy={busy === "submit"} onClick={submit}>
        {busy === "submit" ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
        {busy === "submit" ? busyLabel : t(info.action)}
      </Button>}
  </div>;
}
