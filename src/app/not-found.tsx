import Link from "next/link";
import { getRequestDictionary } from "@/lib/i18n/locale";

/**
 * Root 404. Stays at `app/not-found.tsx` (the root layout is still `app/layout.tsx`),
 * so unmatched URLs render themed and localized — no `experimental.globalNotFound`
 * needed, unlike a layout nested under a `[lang]` segment.
 */
export default async function NotFound() {
  const dict = await getRequestDictionary();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="font-display text-6xl font-extrabold text-zinc-800">404</p>
      <h1 className="mt-3 font-display text-2xl font-bold">{dict.errors.notFoundTitle}</h1>
      <p className="mt-2 text-sm text-zinc-500">{dict.errors.notFoundCopy}</p>
      <Link href="/home" className="mt-6 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-zinc-950">{dict.errors.goHome}</Link>
    </main>
  );
}
