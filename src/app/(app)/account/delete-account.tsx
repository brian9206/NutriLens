"use client";

import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/provider";

export function DeleteAccount() {
  const t = useT();
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function removeAccount() {
    if (confirm !== "DELETE") return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: confirm }),
      });
      if (response.ok) {
        indexedDB.deleteDatabase("nutrilens");
        window.location.replace("/");
        return;
      }
      setMessage(t("accountActions.couldNotDelete"));
    } catch {
      setMessage(t("accountActions.couldNotDelete"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="delete-account-heading"
      className="rounded-lg border border-red-500/25 bg-panel p-4"
    >
      <h3
        id="delete-account-heading"
        className="flex items-center gap-2 font-display text-base font-bold text-red-300"
      >
        <Trash2 className="size-4" aria-hidden />
        {t("accountActions.deleteTitle")}
      </h3>
      <p className="mt-2 text-sm leading-5 text-subtle">{t("accountActions.deleteCopy")}</p>
      <label
        htmlFor="delete-account-confirm"
        className="mt-4 block text-sm font-medium text-subtle"
      >
        {t("accountActions.deletionConfirmation")}
      </label>
      <Input
        id="delete-account-confirm"
        className="mt-1.5 text-base sm:text-sm"
        value={confirm}
        onChange={(event) => setConfirm(event.target.value)}
        placeholder={t("accountActions.deletePlaceholder")}
        autoComplete="off"
      />
      <Button
        className="mt-3 w-full sm:w-auto"
        variant="destructive"
        disabled={confirm !== "DELETE" || busy}
        onClick={removeAccount}
      >
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {t("accountActions.deleteButton")}
      </Button>
      {message && (
        <p role="alert" className="mt-2 text-sm text-subtle">
          {message}
        </p>
      )}
    </section>
  );
}
