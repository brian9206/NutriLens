import type { Metadata } from "next";
import { OfflineSnapshotReader } from "@/components/offline-snapshot";
import { getRequestDictionary } from "@/lib/i18n/locale";

export const metadata: Metadata = { title: "Offline" };

/**
 * Served from the service-worker cache while offline, so it is deliberately unprefixed
 * (`public/sw.js` caches "/offline"). Its copy comes from the dictionary resolved for
 * the request that populated the cache.
 */
export default async function OfflinePage() {
  const dict = await getRequestDictionary();
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <span className="text-5xl">📡</span>
      <h1 className="mt-4 font-display text-3xl font-extrabold">{dict.offline.title}</h1>
      <p className="mt-2 text-sm leading-6 text-zinc-400">{dict.offline.copy}</p>
      <OfflineSnapshotReader />
      {/* A real navigation is required: this page is served from the service-worker
          cache and "Try again" must re-attempt the network request, which <Link>'s
          client-side transition would not do. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/home" className="mt-6 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-zinc-950">{dict.offline.tryAgain}</a>
    </div>
  );
}
