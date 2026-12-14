"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartColumn, Home, NotebookText, ScanLine, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";

// The diary sits next to Home because scanning is logging: every completed scan becomes an entry,
// so there is no separate "archive" destination any more. The weekly report is the chart-based
// view of the same records. Scanning is the primary action, so it floats in the centre between
// the two pairs of destinations instead of being one slot among five.
const leftItems = [
  { href: "/home", labelKey: "nav.home", icon: Home },
  { href: "/diary", labelKey: "nav.diary", icon: NotebookText },
] as const;

const rightItems = [
  { href: "/insights/weekly", labelKey: "nav.weekly", icon: ChartColumn },
  { href: "/account", labelKey: "nav.account", icon: UserRound },
] as const;

const scanHref = "/scanner";

export function AppNav() {
  const pathname = usePathname();
  const t = useT();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const scanActive = isActive(scanHref);

  const renderLink = ({ href, labelKey, icon: Icon }: (typeof leftItems)[number] | (typeof rightItems)[number]) => {
    const active = isActive(href);
    return (
      <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-bold", active ? "bg-amber-500/10 text-amber-400" : "text-zinc-500 hover:text-zinc-300")}>
        <Icon className="size-5" aria-hidden />
        {t(labelKey)}
      </Link>
    );
  };

  return (
    <nav aria-label={t("nav.primary")} className="fixed inset-x-0 bottom-0 z-40">
      <div className="relative mx-auto w-full max-w-md">
        <div className="safe-bottom flex items-stretch justify-around border-t border-zinc-800/80 bg-zinc-950/85 px-2 pt-2 backdrop-blur-md">
          {leftItems.map(renderLink)}
          <div className="flex min-h-12 w-16 shrink-0 flex-col items-center justify-center">
            <span className={cn("text-[11px] font-bold", scanActive ? "text-amber-400" : "text-zinc-500")}>{t("nav.scanner")}</span>
          </div>
          {rightItems.map(renderLink)}
        </div>
        <Link
          href={scanHref}
          aria-label={t("nav.scanner")}
          aria-current={scanActive ? "page" : undefined}
          className={cn(
            "absolute left-1/2 top-0 z-10 grid size-16 -translate-x-1/2 -translate-y-[65%] place-items-center rounded-full border-4 border-zinc-950 bg-amber-500 text-zinc-950 shadow-lg shadow-amber-500/30 transition active:scale-95",
            scanActive && "ring-4 ring-amber-500/25",
          )}
        >
          <ScanLine className="size-7" aria-hidden />
        </Link>
      </div>
    </nav>
  );
}

