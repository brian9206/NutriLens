"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartColumn, Home, NotebookText, ScanLine, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";

// The diary sits next to Home because scanning is logging: every completed scan becomes an entry,
// so there is no separate "archive" destination any more. The weekly report is the chart-based
// view of the same records, so it lives between the diary and the scanner.
const items = [
  { href: "/home", labelKey: "nav.home", icon: Home },
  { href: "/diary", labelKey: "nav.diary", icon: NotebookText },
  { href: "/insights/weekly", labelKey: "nav.weekly", icon: ChartColumn },
  { href: "/scanner", labelKey: "nav.scanner", icon: ScanLine },
  { href: "/account", labelKey: "nav.account", icon: UserRound },
] as const;

export function AppNav() {
  const pathname = usePathname();
  const t = useT();
  return (
    <nav aria-label={t("nav.primary")} className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
      <div className="safe-bottom mx-auto flex w-full max-w-md items-center justify-around px-2 pt-2">
        {items.map(({ href, labelKey, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-bold", active ? "bg-amber-500/10 text-amber-400" : "text-zinc-500 hover:text-zinc-300")}>
              <Icon className="size-5" aria-hidden />
              {t(labelKey)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

