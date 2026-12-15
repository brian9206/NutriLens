"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, MessageSquareText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/misc";
import { useT } from "@/lib/i18n/provider";
import { canClarifyScan } from "@/lib/scans/status";
import type { ScanDto } from "@/lib/scans/dto";

// The new version only exists once the re-analysis transaction commits, so this is a poll.
const POLL_MS = 2500;
const MAX_POLLS = 60;

/**
 * Lets the user tell the model what it got wrong ("I didn't eat the bread") and re-estimates the
 * scan with that note. Kept next to the edit form: editing fixes the numbers by hand, clarifying
 * asks the model to fix them. Only a completed AI estimate can be clarified.
 */
export function ClarifyScanForm({ scan }: { scan: ScanDto }) {
  const router = useRouter();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const startVersion = useRef(scan.currentVersion);
  const allowed = canClarifyScan(scan.status, scan.current?.provenance);

  useEffect(() => {
    if (!pending) return;
    let stopped = false;
    let attempts = 0;
    async function poll() {
      attempts += 1;
      if (attempts > MAX_POLLS) {
        stopped = true;
        setPending(false);
        setError(t("clarify.failed"));
        return;
      }
      try {
        const response = await fetch(`/api/scans/${scan.id}`, { cache: "no-store" });
        if (!response.ok || stopped) return;
        const body = await response.json();
        if (stopped) return;
        const data = body.data as ScanDto | undefined;
        if (!data) return;
        if (data.status === "FAILED" || data.failureCode === "REANALYSIS_FAILED") {
          stopped = true;
          setPending(false);
          setError(t("clarify.failed"));
          return;
        }
        if (data.status === "COMPLETED" && data.currentVersion > startVersion.current) {
          stopped = true;
          setPending(false);
          setNote("");
          router.refresh();
        }
      } catch {
        // A dropped request is not a failed re-estimate: keep polling.
      }
    }
    const id = window.setInterval(() => { if (!stopped) void poll(); }, POLL_MS);
    return () => { stopped = true; window.clearInterval(id); };
  }, [pending, router, scan.id, t]);

  if (!allowed) return null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const clarification = note.trim();
    if (!clarification) return;
    startVersion.current = scan.currentVersion;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/scans/${scan.id}/clarify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clarification }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setError(body.error?.message || t("clarify.failed"));
        setPending(false);
        return;
      }
      setOpen(false);
    } catch {
      setError(t("clarify.failed"));
      setPending(false);
    }
  }

  if (!open || pending) {
    return <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" onClick={() => { setOpen(true); setError(""); }} disabled={pending}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <MessageSquareText className="size-4" />}
        {pending ? t("clarify.submitting") : t("clarify.button")}
      </Button>
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
    </div>;
  }

  return <form onSubmit={submit} className="mt-3 w-full rounded-lg border border-accent/25 bg-accent/5 p-4">
    <h2 className="font-display text-lg font-bold text-accent">{t("clarify.title")}</h2>
    <p className="mb-3 text-xs leading-5 text-amber-300/80">{t("clarify.copy")}</p>
    {scan.clarifications.length > 0 && <div className="mb-3">
      <Label>{t("clarify.previous")}</Label>
      <ul className="space-y-1 text-[13px] leading-5 text-zinc-400">
        {scan.clarifications.map((item, index) => <li key={`${item}-${index}`} className="rounded-md bg-zinc-900/50 px-2 py-1">“{item}”</li>)}
      </ul>
    </div>}
    <Label htmlFor="scan-clarification">{t("clarify.noteLabel")}</Label>
    <Textarea
      id="scan-clarification"
      value={note}
      onChange={(event) => setNote(event.target.value)}
      placeholder={t("clarify.placeholder")}
      maxLength={500}
      required
    />
    {error && <p role="alert" className="mt-3 text-xs text-red-300">{error}</p>}
    <div className="mt-4 flex gap-2">
      <Button type="button" variant="ghost" onClick={() => setOpen(false)}><X className="size-4" />{t("common.cancel")}</Button>
      <Button type="submit" className="flex-1" disabled={note.trim().length < 2}><Check className="size-4" />{t("clarify.submit")}</Button>
    </div>
  </form>;
}
