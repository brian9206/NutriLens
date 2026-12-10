"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/provider";
export function SessionsActions() {
  const router = useRouter(); const t = useT(); const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  async function revokeOthers() {
    setBusy(true); setMessage("");
    const response = await fetch("/api/account/sessions", { method: "DELETE" });
    setMessage(response.ok ? t("sessions.revoked") : t("sessions.revokeFailed"));
    setBusy(false); router.refresh();
  }
  return <div className="mt-3"><Button variant="destructive" disabled={busy} onClick={revokeOthers}>{t("sessions.revokeOthers")}</Button>{message && <p className="mt-2 text-xs text-zinc-400">{message}</p>}</div>;
}
