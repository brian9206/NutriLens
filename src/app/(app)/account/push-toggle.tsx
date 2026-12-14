"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/provider";

function keyBytes(base64: string) {
  const padded = base64.padEnd(base64.length + ((4 - base64.length % 4) % 4), "=").replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

export function PushToggle({ publicKey }: { publicKey?: string }) {
  const t = useT();
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  async function enable() {
    if (!publicKey) { setMessage(t("push.notConfigured")); return; }
    setBusy(true); setMessage("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error(t("push.permissionDenied"));
      // `ready` never resolves without a registration (development skips it — see
      // `PwaRegistration`), so check first instead of leaving the toggle stuck on "busy".
      if (!(await navigator.serviceWorker.getRegistration("/"))) throw new Error(t("push.noServiceWorker"));
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
      const body = subscription.toJSON();
      const response = await fetch("/api/push/subscriptions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: body.endpoint, keys: body.keys, platform: navigator.userAgent.slice(0, 100) }) });
      if (!response.ok) throw new Error(t("push.subscriptionFailed"));
      setMessage(t("push.enabled"));
    } catch (e) { setMessage(e instanceof Error ? e.message : t("push.couldNotEnable")); } finally { setBusy(false); }
  }
  async function test() {
    setBusy(true); setMessage("");
    const response = await fetch("/api/push/test", { method: "POST" }); const body = await response.json();
    setMessage(response.ok ? t("push.testSent") : body.error?.message || t("push.couldNotSend"));
    setBusy(false);
  }
  return <div className="mt-2 flex flex-wrap gap-2"><Button size="sm" disabled={busy} onClick={enable}>{t("push.enable")}</Button><Button size="sm" variant="outline" disabled={busy} onClick={test}>{t("push.sendTest")}</Button>{message && <p className="w-full text-[10px] text-zinc-400">{message}</p>}</div>;
}
