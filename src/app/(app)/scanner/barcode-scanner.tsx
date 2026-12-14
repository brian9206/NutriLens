"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/provider";

export function BarcodeScanner({ onDetected }: { onDetected: (code: string) => void }) {
  const t = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState("");
  const [manual, setManual] = useState("");

  useEffect(() => () => { controlsRef.current?.stop(); }, []);

  async function start() {
    setError("");
    try {
      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      const reader = new BrowserMultiFormatReader();
      if (!videoRef.current) return;
      setActive(true);
      controlsRef.current = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" } }, audio: false },
        videoRef.current,
        (result) => {
          if (!result) return;
          const code = result.getText();
          if (!/^\d{8,14}$/.test(code)) return;
          controlsRef.current?.stop();
          setActive(false);
          onDetected(code);
        },
      );
    } catch {
      setActive(false);
      setError(t("scanner.cameraFailed"));
    }
  }
  function stop() { controlsRef.current?.stop(); setActive(false); }

  return <div className="space-y-3 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)] lg:items-start lg:gap-4 lg:space-y-0">
    <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900">
      <video ref={videoRef} muted playsInline className="size-full object-cover" />
      {!active && <div className="absolute inset-0 grid place-items-center text-center"><div><Camera className="mx-auto mb-2 size-8 text-zinc-600" /><p className="text-xs text-zinc-500">{t("scanner.liveCamera")}</p></div></div>}
      {active && <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 bg-amber-400 shadow-[0_0_12px_#f59e0b]" />}
    </div>
    <div className="space-y-3">
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      <Button className="w-full" onClick={active ? stop : start} variant={active ? "secondary" : "default"}>{active ? <CameraOff className="size-4" /> : <Camera className="size-4" />}{active ? t("scanner.stopCamera") : t("scanner.startCamera")}</Button>
      <div className="flex gap-2"><Input aria-label={t("scanner.barcodeLabel")} inputMode="numeric" value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, ""))} placeholder={t("scanner.barcodePlaceholder")} /><Button disabled={!/^\d{8,14}$/.test(manual)} onClick={() => onDetected(manual)}><Loader2 className="size-4" />{t("scanner.lookup")}</Button></div>
    </div>
  </div>;
}
