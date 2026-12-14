"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { IScannerControls } from "@zxing/browser";
import { Camera, CameraOff, CheckCircle2, Loader2, RefreshCw, ScanBarcode, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { useT } from "@/lib/i18n/provider";

type Phase = "starting" | "active" | "stopped" | "error";

type Props = {
  onDetected: (code: string) => void;
  busy: boolean;
  productName: string;
  onScanAnother: () => void;
};

export function BarcodeScanner({ onDetected, busy, productName, onScanAnother }: Props) {
  const t = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const generationRef = useRef(0);
  const detectedRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  const [phase, setPhase] = useState<Phase>("starting");
  const [detectedCode, setDetectedCode] = useState("");
  const [manual, setManual] = useState("");

  useEffect(() => { onDetectedRef.current = onDetected; }, [onDetected]);

  const start = useCallback(async () => {
    const attempt = generationRef.current + 1;
    generationRef.current = attempt;
    detectedRef.current = false;
    setPhase("starting");
    try {
      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      if (attempt !== generationRef.current) return;
      const video = videoRef.current;
      if (!video) throw new Error("Video element unavailable");
      const reader = new BrowserMultiFormatReader();
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" } }, audio: false },
        video,
        (result) => {
          if (!result || attempt !== generationRef.current || detectedRef.current) return;
          const code = result.getText();
          if (!/^\d{8,14}$/.test(code)) return;
          detectedRef.current = true;
          generationRef.current += 1;
          controlsRef.current?.stop();
          controlsRef.current = null;
          setDetectedCode(code);
          onDetectedRef.current(code);
        },
      );
      // A tab change, Stop, or detection can happen while getUserMedia is still resolving.
      // Stop the late stream instead of leaving it running or updating stale state.
      if (attempt !== generationRef.current || detectedRef.current) {
        controls.stop();
        return;
      }
      controlsRef.current = controls;
      setPhase("active");
    } catch {
      if (attempt !== generationRef.current) return;
      controlsRef.current?.stop();
      controlsRef.current = null;
      setPhase("error");
    }
  }, []);

  useEffect(() => {
    // Start after the effect has finished so camera setup and its permission prompt remain an
    // external browser operation rather than a synchronous state update during the effect.
    const timer = window.setTimeout(() => { void start(); }, 0);
    return () => {
      window.clearTimeout(timer);
      generationRef.current += 1;
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, [start]);

  function stopCamera() {
    generationRef.current += 1;
    controlsRef.current?.stop();
    controlsRef.current = null;
    setPhase("stopped");
  }

  function lookupManual() {
    if (!/^\d{8,14}$/.test(manual) || busy) return;
    generationRef.current += 1;
    controlsRef.current?.stop();
    controlsRef.current = null;
    detectedRef.current = true;
    setDetectedCode(manual);
    onDetectedRef.current(manual);
  }

  function scanAnother() {
    onScanAnother();
    setDetectedCode("");
    setManual("");
    void start();
  }

  if (detectedCode) {
    const lookingUp = busy && !productName;
    return <div className="rounded-2xl border border-zinc-800 bg-zinc-950/50 p-4" aria-busy={busy}>
      <div role="status" aria-live="polite">
        <div className="flex items-start gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-full bg-zinc-800 text-amber-300">
            {lookingUp ? <Loader2 className="size-5 animate-spin" /> : productName ? <CheckCircle2 className="size-5 text-emerald-300" /> : <ScanBarcode className="size-5" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{t("scanner.barcodeDetected")}</p>
            <p className="mt-0.5 font-display text-lg font-bold tabular">{detectedCode}</p>
            {lookingUp && <p className="mt-2 flex items-center gap-2 text-sm text-cyan-300"><Loader2 className="size-4 animate-spin" />{t("scanner.lookingUp")}</p>}
          </div>
        </div>

        {productName && <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3">
          <p className="text-sm font-bold text-amber-200">{productName}</p>
          <p className="mt-1 text-xs text-amber-500">{t("scanner.openFoodFactsNote")}</p>
        </div>}
      </div>

      {!busy && <div className="mt-4 flex flex-wrap gap-2">
        {!productName && <Button size="sm" variant="secondary" onClick={() => onDetectedRef.current(detectedCode)}><RefreshCw className="size-4" />{t("scanner.retryLookup")}</Button>}
        <Button size="sm" variant="outline" onClick={scanAnother}><ScanBarcode className="size-4" />{t("scanner.scanAnother")}</Button>
      </div>}
    </div>;
  }

  return <div className="grid gap-4 md:grid-cols-[minmax(0,1.35fr)_minmax(15rem,1fr)] md:items-start">
    <div className="space-y-3">
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
        <video ref={videoRef} muted playsInline className="size-full object-cover" />

        {phase === "starting" && <div className="absolute inset-0 grid place-items-center bg-zinc-950/80 text-center"><div><Loader2 className="mx-auto size-7 animate-spin text-amber-400" /><p className="mt-2 text-xs text-zinc-400">{t("scanner.startingCamera")}</p></div></div>}
        {phase === "active" && <div className="pointer-events-none absolute inset-0">
          <div className="absolute inset-[18%] rounded-xl border-2 border-amber-400/80 shadow-[0_0_0_9999px_rgba(9,9,11,0.4)]" />
          <p className="absolute inset-x-3 bottom-3 rounded-lg bg-zinc-950/75 px-3 py-2 text-center text-xs font-semibold text-zinc-100">{t("scanner.pointCamera")}</p>
        </div>}
        {phase === "stopped" && <div className="absolute inset-0 grid place-items-center bg-zinc-950/80 text-center"><div><CameraOff className="mx-auto size-7 text-zinc-500" /><p className="mt-2 text-xs text-zinc-400">{t("scanner.cameraStopped")}</p></div></div>}
        {phase === "error" && <div className="absolute inset-0 grid place-items-center bg-zinc-950/85 p-5 text-center"><div><CameraOff className="mx-auto size-7 text-zinc-500" /><p className="mt-2 text-xs leading-5 text-zinc-400">{t("scanner.cameraFailed")}</p></div></div>}
      </div>

      {phase === "active" && <Button className="w-full" variant="secondary" onClick={stopCamera}><CameraOff className="size-4" />{t("scanner.stopCamera")}</Button>}
      {(phase === "error" || phase === "stopped") && <Button className="w-full" onClick={() => void start()}><Camera className="size-4" />{t("scanner.retryCamera")}</Button>}
    </div>

    <div>
      <Label htmlFor="scanner-manual-barcode">{t("scanner.manualBarcode")}</Label>
      <div className="flex gap-2">
        <Input id="scanner-manual-barcode" aria-label={t("scanner.barcodeLabel")} inputMode="numeric" autoComplete="off" maxLength={14} value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, ""))} placeholder={t("scanner.barcodePlaceholder")} />
        <Button className="shrink-0" disabled={!/^\d{8,14}$/.test(manual) || busy} onClick={lookupManual}><Search className="size-4" />{t("scanner.lookup")}</Button>
      </div>
    </div>
  </div>;
}
