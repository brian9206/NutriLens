"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartColumn,
  Home,
  NotebookText,
  PanelLeftClose,
  PanelLeftOpen,
  ScanLine,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/ui/logo";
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

export function AppNav({
  collapsed,
  onToggle,
}: {
  collapsed: boolean | null;
  onToggle: () => void;
}) {
  const pathname = usePathname();
  const t = useT();
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);
  const scanActive = isActive(scanHref);

  // Pre-hydration the sidebar defaults to collapsed on tablet and expanded on desktop,
  // matching the CSS width defaults in AppShell.
  const sidebarLabel =
    collapsed === null
      ? "max-w-[10rem] md:max-w-0 md:opacity-0 lg:max-w-[10rem] lg:opacity-100"
      : collapsed
        ? "max-w-[10rem] md:max-w-0 md:opacity-0"
        : "max-w-[10rem] opacity-100";
  const rowJustify =
    collapsed === null
      ? "md:justify-center lg:justify-start"
      : collapsed
        ? "md:justify-center"
        : "md:justify-start";
  const horizontalPadding =
    collapsed === null
      ? "md:px-2 lg:px-3"
      : collapsed
        ? "md:px-2"
        : "md:px-3";
  const sidebarGap =
    collapsed === null ? "md:gap-0 lg:gap-3" : collapsed ? "md:gap-0" : "md:gap-3";
  const brandJustify =
    collapsed === null
      ? "md:justify-center lg:justify-between"
      : collapsed
        ? "md:justify-center"
        : "md:justify-between";
  const brandPadding =
    collapsed === null
      ? "md:px-0 lg:px-3"
      : collapsed
        ? "md:px-0"
        : "md:px-3";
  const expanded = collapsed !== true;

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
          "relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-md px-2 text-[12px] font-bold uppercase tracking-wider transition-colors md:min-h-10 md:flex-none md:flex-row md:font-normal",
          sidebarGap,
          horizontalPadding,
          rowJustify,
          active
            ? "text-accent md:bg-raised md:before:absolute md:before:bottom-2 md:before:left-0 md:before:top-2 md:before:w-px md:before:bg-accent"
            : "text-faint hover:text-subtle",
        )}
      >
        <Icon className="size-5 md:size-4" aria-hidden />
        <span className={cn("overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-200 ease-out", sidebarLabel)}>{t(labelKey)}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label={t("nav.primary")}
      className="fixed inset-x-0 bottom-0 z-40 md:inset-y-0 md:right-auto md:w-[var(--sidebar-w)] md:transition-[width] md:duration-200 md:ease-out"
    >
      <div className="safe-bottom flex w-full items-stretch justify-around border-t border-hairline bg-panel/95 px-2 pt-2 backdrop-blur-md md:h-full md:flex-col md:items-stretch md:justify-start md:gap-1 md:border-r md:border-t-0 md:bg-panel md:p-3">
        <div
          className={cn(
            "hidden h-12 shrink-0 items-center border-b border-hairline pb-3 md:flex",
            brandJustify,
            brandPadding,
          )}
        >
          <Link
            href="/home"
            aria-label="NutriLens"
            className={cn(
              "min-w-0 items-center gap-2.5",
              collapsed === null ? "hidden lg:flex" : collapsed ? "hidden" : "flex",
            )}
          >
            <LogoMark className="size-8 shrink-0 rounded-[0.6rem]" />
            <span className="whitespace-nowrap font-display text-base font-extrabold leading-none tracking-tight text-ink">
              NutriLens
            </span>
          </Link>
          <button
            type="button"
            onClick={onToggle}
            aria-label={t(expanded ? "nav.collapse" : "nav.expand")}
            aria-expanded={expanded}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-subtle transition-colors hover:bg-raised hover:text-ink"
          >
            {collapsed === null ? (
              <>
                <PanelLeftOpen className="size-4 lg:hidden" aria-hidden />
                <PanelLeftClose className="hidden size-4 lg:block" aria-hidden />
              </>
            ) : collapsed ? (
              <PanelLeftOpen className="size-4" aria-hidden />
            ) : (
              <PanelLeftClose className="size-4" aria-hidden />
            )}
          </button>
        </div>
        {leftItems.map(renderLink)}
        <div className="relative flex-1 scale-125 -translate-y-1/4 md:relative md:flex-none md:scale-100 md:translate-y-0">
          <Link
            href={scanHref}
            aria-current={scanActive ? "page" : undefined}
            className={cn(
              "absolute left-1/2 top-1/2 z-10 flex size-16 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-0.5 rounded-full border-4 border-canvas bg-accent text-canvas transition hover:bg-amber-300 active:scale-95 md:relative md:left-auto md:top-auto md:z-auto md:size-auto md:min-h-10 md:w-full md:translate-x-0 md:translate-y-0 md:flex-row md:rounded-md md:border-0 md:bg-transparent md:text-faint md:hover:bg-transparent md:hover:text-subtle md:active:scale-100 md:shadow-none",
              sidebarGap,
              rowJustify,
              horizontalPadding,
              scanActive &&
                "bg-amber-300 md:bg-raised md:text-accent md:hover:bg-raised md:hover:text-accent md:before:absolute md:before:bottom-2 md:before:left-0 md:before:top-2 md:before:w-px md:before:bg-accent",
            )}
          >
            <ScanLine className="size-6 md:size-4" aria-hidden />
            <span
              className={cn(
                "overflow-hidden whitespace-nowrap text-[12px] font-bold leading-none transition-[max-width,opacity] duration-200 ease-out md:text-[12px] md:font-normal md:uppercase md:leading-normal md:tracking-wider",
                sidebarLabel,
              )}
            >
              {t("nav.scanner")}
            </span>
          </Link>
        </div>
        {rightItems.map(renderLink)}
      </div>
    </nav>
  );
}
