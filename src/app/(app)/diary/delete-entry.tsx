"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useT } from "@/lib/i18n/provider";

/** Removing a food from the diary soft-deletes the entry; the scan row and photo are kept. */
export function DeleteEntry({ entryId, foodName }: { entryId: string; foodName: string }) {
  const router = useRouter();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  async function remove() {
    setBusy(true); setError("");
    const response = await fetch(`/api/food-log/${entryId}`, { method: "DELETE" });
    if (response.ok) { setOpen(false); router.refresh(); } else setError(t("diary.couldNotDelete"));
    setBusy(false);
  }
  return <>
    <Button
      size="icon"
      variant="ghost"
      onClick={() => { setError(""); setOpen(true); }}
      disabled={busy}
      aria-label={t("common.delete")}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4 text-red-400" />}
    </Button>
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => { setOpen(next); if (!next) setError(""); }}
      title={t("diary.deleteConfirm", { food: foodName })}
      description={t("diary.deleteConfirmDetail")}
      confirmLabel={t("common.delete")}
      onConfirm={remove}
      error={error}
    />
  </>;
}
