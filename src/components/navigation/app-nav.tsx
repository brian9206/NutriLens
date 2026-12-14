"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartColumn,
  Home,
  NotebookText,
  ScanLine,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";

// The diary sits next to Home because scanning is logging: every completed scan becomes an entry,
// so there is no separate "archive" destination any more. The weekly report is the chart-based
// view of the same records. Scanning is the primary action, so it takes the centre slot as a
// larger circular button instead of a plain icon.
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
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);
  const scanActive = isActive(scanHref);

  const renderLink = ({
    href,
    labelKey,
    icon: Icon,
  }: (typeof leftItems)[number] | (typeof rightItems)[number]) => {
    const active = isActive(href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-bold lg:min-h-12 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-sm",
          active ? "text-amber-400 lg:bg-zinc-900" : "text-zinc-500 hover:text-zinc-300",
        )}
      >
        <Icon className="size-5" aria-hidden />
        {t(labelKey)}
      </Link>
    );
  };

  return (
    <nav
      aria-label={t("nav.primary")}
      className="fixed inset-x-0 bottom-0 z-40 lg:inset-y-0 lg:right-auto lg:w-60"
    >
      <div className="safe-bottom mx-auto flex w-full max-w-md items-stretch justify-around border-t border-zinc-800/80 bg-zinc-950/85 px-2 pt-3 backdrop-blur-md sm:max-w-2xl md:px-4 lg:h-full lg:max-w-none lg:flex-col lg:items-stretch lg:justify-start lg:gap-1 lg:border-r lg:border-t-0 lg:bg-zinc-950 lg:p-4">
        <div className="hidden h-16 shrink-0 items-center px-4 font-display text-2xl font-extrabold tracking-tight text-amber-400 lg:flex">
          NutriLens
        </div>
        {leftItems.map(renderLink)}
        <div className="relative flex-1 scale-125 -translate-y-1/4 lg:relative lg:flex-none lg:scale-100 lg:translate-y-0 lg:p-1">
          <Link
            href={scanHref}
            aria-current={scanActive ? "page" : undefined}
            className={cn(
              "absolute left-1/2 top-1/2 z-10 flex size-16 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-0.5 rounded-full border-4 border-zinc-950 bg-amber-500 text-zinc-950 shadow-[0_10px_24px_-8px_rgba(245,158,11,0.55)] transition hover:bg-amber-400 active:scale-95 lg:relative lg:left-auto lg:top-auto lg:size-auto lg:min-h-12 lg:w-full lg:translate-x-0 lg:translate-y-0 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-xl lg:border-0 lg:px-4 lg:shadow-none",
              scanActive && "bg-amber-400 ring-4 ring-amber-500/30",
            )}
          >
            <ScanLine className="size-6 lg:size-5" aria-hidden />
            <span className="text-[10px] font-bold leading-none lg:text-sm">
              {t("nav.scanner")}
            </span>
          </Link>
        </div>
        {rightItems.map(renderLink)}
      </div>
    </nav>
  );
}
