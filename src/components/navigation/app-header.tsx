import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { getRequestDictionary } from "@/lib/i18n/locale";

// Server component: reads the request dictionary directly instead of a client hook.
export async function AppHeader({ name, image, title = "NutriLens" }: { name?: string | null; image?: string | null; title?: string }) {
  const dict = await getRequestDictionary();
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md lg:hidden">
      <div className="mx-auto flex h-16 w-full max-w-md items-center justify-between px-5 sm:max-w-2xl sm:px-6 md:px-8">
        <span className="font-display text-xl font-extrabold tracking-tight text-amber-400">{title}</span>
        <Link href="/account" aria-label={dict.header.openAccount}>
          <Avatar name={name} src={image} className="size-9" />
        </Link>
      </div>
    </header>
  );
}
