"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { Camera, FileText, Loader2, ScanBarcode, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";
import { createScan } from "./scanner-utils";
import { BarcodeScanner } from "./barcode-scanner";
import { MealScanner } from "./meal-scanner";

type Mode = "IMAGE" | "TEXT" | "BARCODE";

const modeInfo = {
  IMAGE: { title: "scanner.modeMealTitle", hint: "scanner.modeMealHint", action: "scanner.analyzeMeal" },
  BARCODE: { title: "scanner.modeBarcodeTitle", hint: "scanner.modeBarcodeHint", action: "scanner.analyzeProduct" },
  TEXT: { title: "scanner.modeTextTitle", hint: "scanner.modeTextHint", action: "scanner.analyzeText" },
} as const;

export function ScannerClient() {
  const router = useRouter();
  const t = useT();
  const tabs = [
    { id: "IMAGE" as const, label: t("scanner.tabMeal"), icon: Camera },
    { id: "BARCODE" as const, label: t("scanner.tabBarcode"), icon: ScanBarcode },
    { id: "TEXT" as const, label: t("scanner.tabText"), icon: FileText },
  ];
  const [mode, setMode] = useState<Mode>("IMAGE");
  const [text, setText] = useState("");
  const [barcode, setBarcode] = useState("");
  const [productName, setProductName] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lookupRef = useRef<AbortController | null>(null);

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
      const scanId = mode === "TEXT"
        ? await createScan({ source: "TEXT", textInput: text }, t)
        : await createScan({ source: "BARCODE", barcode }, t);
      router.push(`/scans/${scanId}`);
    } catch (e) { setError(e instanceof Error ? e.message : t("scanner.couldNotSubmit")); }
    finally { setBusy(""); }
  }
  const canSubmit = mode === "TEXT" ? text.trim().length >= 2 : Boolean(barcode && productName);
  const info = modeInfo[mode];
  const tabsLocked = busy === "submit";

  return <div className="mt-6 md:max-w-4xl">
    <div role="tablist" aria-label={t("scanner.scanInput")} className="grid grid-cols-3 gap-1 rounded-lg border border-hairline bg-panel p-1">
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
        className={cn("flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-md px-1 text-[12px] uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:pointer-events-none disabled:opacity-50", mode === id ? "bg-raised text-accent" : "text-subtle hover:text-ink")}
      ><Icon className="size-4" aria-hidden />{label}</button>)}
    </div>

    <section id="scanner-panel" role="tabpanel" aria-labelledby={`scanner-tab-${mode.toLowerCase()}`} aria-busy={Boolean(busy)} tabIndex={0} className="mt-3 rounded-lg border border-hairline bg-panel p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:p-5">
      <h2 className="font-display text-lg font-bold">{t(info.title)}</h2>
      <p className="mt-1 text-sm leading-6 text-subtle">{t(info.hint)}</p>

      <div className="mt-4">
        <MealScanner className={mode === "IMAGE" ? "" : "hidden"} onBusyChange={(next) => setBusy(next ? "submit" : "")} />

        {mode === "BARCODE" && <BarcodeScanner onDetected={lookupBarcode} busy={Boolean(busy)} productName={productName} onScanAnother={resetBarcode} />}

        {mode === "TEXT" && <div>
          <Label htmlFor="food-text">{t("scanner.describeLabel")}</Label>
          <Textarea id="food-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={6} placeholder={t("scanner.describePlaceholder")} disabled={busy === "submit"} />
          <p className="mt-1 text-right text-[12px] tabular-nums text-faint">{text.length}/2000</p>
        </div>}
      </div>
    </section>

    {error && <p role="alert" className="mt-3 rounded-md border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

    {mode !== "IMAGE" && <Button className="mt-5 w-full" size="lg" disabled={!canSubmit || Boolean(busy)} aria-busy={busy === "submit"} onClick={submit}>
      {busy === "submit" ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
      {busy === "submit" ? t("scanner.startingAnalysis") : t(info.action)}
    </Button>}
  </div>;
}
