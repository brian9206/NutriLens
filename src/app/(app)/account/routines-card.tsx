"use client";

import { useEffect, useState } from "react";
import { Droplets, Moon, Utensils } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useT } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "nutrilens:routines";

type RoutineKey = "hydration" | "meals" | "windDown";
type Routines = Record<RoutineKey, boolean>;

export function RoutinesCard() {
  const t = useT();
  const [routines, setRoutines] = useState<Routines>({
    hydration: false,
    meals: false,
    windDown: false,
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<Routines>;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRoutines({
        hydration: Boolean(parsed.hydration),
        meals: Boolean(parsed.meals),
        windDown: Boolean(parsed.windDown),
      });
    } catch {
      // Ignore unavailable or malformed local state.
    }
  }, []);

  function toggle(key: RoutineKey) {
    setRoutines((previous) => {
      const next = { ...previous, [key]: !previous[key] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore unavailable local storage.
      }
      return next;
    });
  }

  const items = [
    { key: "hydration", label: t("home.routineHydration"), icon: Droplets },
    { key: "meals", label: t("home.routineMeals"), icon: Utensils },
    { key: "windDown", label: t("home.routineWindDown"), icon: Moon },
  ] as const;

  return (
    <Card className="mt-0">
      <h2 className="font-display text-base font-bold">{t("home.routinesTitle")}</h2>
      <div className="mt-3 space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = routines[item.key];
          return (
            <button
              key={item.key}
              type="button"
              role="switch"
              aria-checked={active}
              onClick={() => toggle(item.key)}
              className="flex w-full items-center justify-between rounded-md px-1 py-2 text-left transition-colors hover:bg-raised"
            >
              <span className="flex items-center gap-2 text-xs text-ink/90">
                <Icon className={cn("size-3.5", active ? "text-accent" : "text-subtle")} aria-hidden />
                {item.label}
              </span>
              <span
                className={cn(
                  "relative h-4 w-7 rounded-full border transition-colors",
                  active ? "border-accent/60 bg-accent/25" : "border-hairline bg-raised",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 size-2.5 rounded-full transition-all",
                    active ? "left-3.5 bg-accent" : "left-0.5 bg-faint",
                  )}
                />
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
