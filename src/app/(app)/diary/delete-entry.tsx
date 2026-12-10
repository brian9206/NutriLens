"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/provider";

/** Removing a food from the diary soft-deletes the entry; the scan row and photo are kept. */
export function DeleteEntry({ entryId, foodName }: { entryId: string; foodName: string }) {
  const router = useRouter();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function remove() {
    if (!confirm(t("diary.deleteConfirm", { food: foodName }))) return;
    setBusy(true); setError("");
    const response = await fetch(`/api/food-log/${entryId}`, { method: "DELETE" });
    if (response.ok) router.refresh(); else setError(t("diary.couldNotDelete"));
    setBusy(false);
  }
  return <Button size="icon" variant="ghost" onClick={remove} disabled={busy} aria-label={error || t("common.delete")}>
    {busy ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4 text-red-400" />}
  </Button>;
}
