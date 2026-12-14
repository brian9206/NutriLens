"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Droplet, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/provider";

export function AddWater({
  date,
  target,
}: {
  date: string;
  target: number | null;
}) {
  const router = useRouter();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("250");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function add(ml: number) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/hydration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientMutationId: crypto.randomUUID(),
          amountMl: ml,
          consumedAt: new Date().toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.error?.message || t("home.failedToAddWater"));
      setOpen(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("home.failedToAddWater"));
    } finally {
      setLoading(false);
    }
  }
  async function removeToday() {
    const response = await fetch("/api/food-log?date=" + date);
    const body = await response.json();
    const water = body.data?.water ?? [];
    for (const entry of water)
      await fetch(`/api/hydration/${entry.id}`, { method: "DELETE" });
    router.refresh();
  }
  return (
    <>
      <div className="mt-4 flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setOpen(!open)}>
          <Plus className="size-3" />
          {t("home.addWater")}
        </Button>
        {target && (
          <span className="self-center text-[10px] text-zinc-600">
            {t("home.waterGoal", { amount: (target / 1000).toFixed(2) })}
          </span>
        )}
      </div>
      {open && (
        <div className="mt-3 rounded-xl bg-zinc-800 p-3">
          <div className="flex gap-2">
            {[250, 350, 500].map((ml) => (
              <Button
                key={ml}
                size="sm"
                variant="secondary"
                disabled={loading}
                onClick={() => add(ml)}
              >
                {ml} {t("common.ml")}
              </Button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <Input
              aria-label={t("home.customWaterAmount")}
              type="number"
              min="1"
              max="5000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <Button
              className="min-w-[80px] h-full d-flex items-center justify-center gap-1 self-center"
              size="sm"
              disabled={loading || !Number(amount)}
              onClick={() => add(Number(amount))}
            >
              {loading ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <Droplet className="size-3" />
              )}
              {t("home.add")}
            </Button>
          </div>
          <button
            type="button"
            onClick={removeToday}
            className="mt-3 flex min-h-9 items-center gap-1 text-[11px] text-red-300"
          >
            <Trash2 className="size-3" />
            {t("home.removeTodayWater")}
          </button>
          {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
        </div>
      )}
    </>
  );
}
