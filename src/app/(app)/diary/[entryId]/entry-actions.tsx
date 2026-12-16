"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, Bookmark, Copy, Loader2, RotateCcw, Share2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useT } from "@/lib/i18n/provider";
import type { DiaryEntryDto } from "@/lib/diary/types";

/**
 * Entry-level actions. Bookmark/share/archive only exist for a scanned entry, because those
 * belong to the scan record behind the food.
 */
export function EntryActions({ entry }: { entry: DiaryEntryDto }) {
  const router = useRouter();
  const t = useT();
  const [saved, setSaved] = useState(entry.bookmarked);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [dialog, setDialog] = useState<"archive" | "delete" | null>(null);
  const [dialogError, setDialogError] = useState("");

  async function toggleBookmark() {
    if (!entry.scanId) return;
    setBusy("bookmark");
    const response = await fetch(`/api/scans/${entry.scanId}/bookmark`, { method: saved ? "DELETE" : "PUT" });
    if (response.ok) { setSaved(!saved); router.refresh(); }
    setBusy("");
  }
  async function share() {
    if (!entry.scanId) return;
    setBusy("share"); setMessage("");
    const response = await fetch(`/api/scans/${entry.scanId}/share`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expiresInHours: 168, entryId: entry.id }) });
    const body = await response.json();
    if (!response.ok) { setMessage(body.error?.message || t("actions.shareFailed")); setBusy(""); return; }
    const url = `${location.origin}${body.data.url}`;
    if (navigator.share) await navigator.share({ title: entry.foodName, url }).catch(() => undefined);
    else { await navigator.clipboard.writeText(url); setMessage(t("actions.shareCopied")); }
    setBusy("");
  }
  async function logAgain() {
    setBusy("again"); setMessage("");
    const response = await fetch("/api/food-log", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientMutationId: crypto.randomUUID(), duplicateOf: entry.id,
        consumedAt: new Date().toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        meal: entry.meal,
      }),
    });
    const body = await response.json();
    if (!response.ok) { setMessage(body.error?.message || t("diary.couldNotUpdate")); setBusy(""); return; }
    router.push(`/diary/${body.data.id}`); router.refresh();
  }
  function openDialog(next: "archive" | "delete") {
    setDialogError("");
    setDialog(next);
  }
  async function archiveScan() {
    if (!entry.scanId) return;
    setBusy("archive");
    const response = await fetch(`/api/scans/${entry.scanId}/archive`, { method: "POST" });
    if (response.ok) { setDialog(null); router.push("/diary"); router.refresh(); } else setDialogError(t("actions.couldNotArchive"));
    setBusy("");
  }
  async function restoreScan() {
    if (!entry.scanId) return;
    setBusy("restore"); setMessage("");
    const response = await fetch(`/api/scans/${entry.scanId}/restore`, { method: "POST" });
    if (response.ok) { router.push("/diary/history?filter=archived"); router.refresh(); } else setMessage(t("actions.couldNotRestore"));
    setBusy("");
  }
  async function deleteScan() {
    if (!entry.scanId) return;
    setBusy("delete");
    const response = await fetch(`/api/scans/${entry.scanId}`, { method: "DELETE" });
    if (response.ok) { setDialog(null); router.push("/diary/history?filter=archived"); router.refresh(); } else setDialogError(t("actions.couldNotDelete"));
    setBusy("");
  }

  return <div className="mt-5">
    <div className="flex flex-wrap gap-2">
      {entry.archived ? <>
        {entry.scanId && <>
          <Button variant="secondary" size="sm" onClick={restoreScan} disabled={busy === "restore"}>{busy === "restore" ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}{t("actions.restoreScan")}</Button>
          <Button variant="outline" size="sm" onClick={share} disabled={busy === "share"}><Share2 className="size-4" />{t("actions.share")}</Button>
          <Button variant="destructive" size="sm" onClick={() => openDialog("delete")} disabled={busy === "delete"}><Trash2 className="size-4" />{t("actions.deleteArchived")}</Button>
        </>}
      </> : <>
        <Button variant="secondary" size="sm" onClick={logAgain} disabled={busy === "again"}>{busy === "again" ? <Loader2 className="size-4 animate-spin" /> : <Copy className="size-4" />}{t("diary.logAgain")}</Button>
        {entry.scanId && <>
          <Button variant="outline" size="sm" onClick={toggleBookmark} disabled={busy === "bookmark"}><Bookmark className={saved ? "size-4 fill-accent text-accent" : "size-4"} />{saved ? t("actions.saved") : t("actions.save")}</Button>
          <Button variant="outline" size="sm" onClick={share} disabled={busy === "share"}><Share2 className="size-4" />{t("actions.share")}</Button>
          <Button variant="outline" size="sm" onClick={() => openDialog("archive")} disabled={busy === "archive"} aria-label={t("actions.archiveScan")}><Archive className="size-4 text-amber-300" />{t("actions.archiveScan")}</Button>
        </>}
      </>}
    </div>
    {message && <p className="mt-2 text-xs text-zinc-400">{message}</p>}
    {entry.scanId && !entry.archived && <p className="mt-3 text-[12px] leading-4 text-zinc-600">{t("diary.deleteEntryHint")}</p>}
    <ConfirmDialog
      open={dialog === "archive"}
      onOpenChange={(next) => { setDialog(next ? "archive" : null); if (!next) setDialogError(""); }}
      title={t("actions.archiveScan")}
      description={t("actions.archiveConfirm")}
      confirmLabel={t("actions.archiveScan")}
      confirmVariant="default"
      onConfirm={archiveScan}
      error={dialogError}
    />
    <ConfirmDialog
      open={dialog === "delete"}
      onOpenChange={(next) => { setDialog(next ? "delete" : null); if (!next) setDialogError(""); }}
      title={t("actions.deleteArchived")}
      description={t("actions.deleteArchivedConfirm")}
      confirmLabel={t("actions.deleteArchived")}
      confirmVariant="destructive"
      onConfirm={deleteScan}
      error={dialogError}
    />
  </div>;
}
