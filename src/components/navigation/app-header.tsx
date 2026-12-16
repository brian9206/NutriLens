import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { BrandLogo, LogoMark } from "@/components/ui/logo";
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
        <Link href="/home" className="flex min-w-0 items-center gap-2">
          {title === "NutriLens" ? (
            <BrandLogo markClassName="size-6 rounded-[0.45rem]" wordmarkClassName="text-sm" />
          ) : (
            <>
              <LogoMark className="size-6 rounded-[0.45rem]" />
              <span className="font-display text-sm font-extrabold tracking-tight text-ink">{title}</span>
            </>
          )}
        </Link>
        {context && (
          <span className="hidden items-center border-l border-hairline pl-2.5 text-[12px] tabular-nums text-subtle md:inline-flex">
            {context}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        {actions}
        <Link href="/account" aria-label={dict.header.openAccount} className="flex items-center">
          <Avatar name={name} src={image} className="size-8 text-[12px]" />
        </Link>
      </div>
    </header>
  );
}
