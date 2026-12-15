import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { getRequestDictionary } from "@/lib/i18n/locale";

// Server component: reads the request dictionary directly instead of a client hook.
export async function AppHeader({
  name,
  image,
  title = "NutriLens",
  context,
  actions,
}: {
  name?: string | null;
  image?: string | null;
  title?: string;
  context?: string;
  actions?: ReactNode;
}) {
  const dict = await getRequestDictionary();
  return (
    <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-2 border-b border-hairline bg-canvas/90 px-4 backdrop-blur md:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <Link href="/home" className="font-display text-sm font-bold tracking-tight text-ink">
          {title === "NutriLens" ? "NUTRILENS" : title}
        </Link>
        <span className="hidden items-center rounded-sm border border-accent/30 bg-accent/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-accent sm:inline-flex">
          {dict.home.brandBadge}
        </span>
        {context && (
          <span className="hidden items-center border-l border-hairline pl-2.5 font-mono text-[10px] tabular-nums text-subtle md:inline-flex">
            {context}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        {actions}
        <Link href="/account" aria-label={dict.header.openAccount}>
          <Avatar name={name} src={image} className="size-8 text-[10px]" />
        </Link>
      </div>
    </header>
  );
}
