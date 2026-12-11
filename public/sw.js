// NutriLens service worker.
//
// Three jobs, in order of importance:
//   1. Auto-update   — a new release activates on its own, without a prompt. The window side
//                      decides when to reload (see `src/components/pwa-registration.tsx`).
//   2. Offline shell — a navigation that cannot reach the server renders `/offline`.
//   3. Web push      — reminders, and focusing the tab a notification points at.
//
// Deliberately out of scope:
//   * Nothing under `/api/` is intercepted or stored. Those responses are per-user (diary,
//     scans, private media) and must not outlive a sign-out on a shared device.
//   * Documents are never cached either, for the same reason — the offline page is the only
//     stored document, and it holds no account data.
//   * Cross-origin requests are left to the browser's own HTTP cache.
//
// `VERSION` is bumped by hand when the precache list or a strategy below changes. `BUILD` is
// restamped by `scripts/stamp-sw.mjs` on every build: a browser only installs a worker whose
// bytes changed, so a deploy that left this file identical would never reach an app that stays
// open. Either constant changes the shell cache name, and `activate` drops the previous release.

const VERSION = "v2";
const BUILD = "dev";
const SHELL_CACHE = `nutrilens-shell-${VERSION}-${BUILD}`;
// Next.js content-hashes everything under `/_next/static/`, so a single cache can serve
// several releases at once. Keeping it across updates means a page that was loaded by the
// previous worker can still fetch its own chunks after the new worker has taken over.
const ASSET_CACHE = "nutrilens-assets";
// Only caches this worker owns are pruned; `nutrilens-private*` (written by the account
// screen) is not ours to delete.
const OWNED_CACHE_PREFIXES = ["nutrilens-shell-", "nutrilens-assets"];
const OFFLINE_URL = "/offline";
const PRECACHE_URLS = [OFFLINE_URL, "/manifest.webmanifest", "/icon.svg", "/icon-maskable.svg"];
// Roughly two Next.js builds worth of chunks; keeps storage bounded across deployments.
const MAX_CACHED_ASSETS = 80;
// Build chunk URLs inside the rendered offline page, e.g. src="/_next/static/chunks/app.js".
const DOCUMENT_ASSET_URL = /\/_next\/static\/[^"'\\\s<>]+/g;
const CACHEABLE_DOCUMENT_ASSET = /\.(?:js|mjs|css|woff2?)$/i;

/**
 * The offline document is useless offline without the build chunks it references: the browser
 * asks us for them and there is no network left to fall back on. Their names are content-hashed
 * at build time, so they cannot be listed here — read them out of the document just cached.
 */
async function precacheDocumentAssets(cache, response) {
  if (!response.headers.get("content-type")?.includes("text/html")) return;
  let html;
  try {
    html = await response.text();
  } catch {
    return;
  }
  const urls = [...new Set(html.match(DOCUMENT_ASSET_URL) || [])].filter((url) =>
    CACHEABLE_DOCUMENT_ASSET.test(url),
  );
  await Promise.all(
    urls.map(async (url) => {
      try {
        if (await cache.match(url)) return;
        const asset = await fetch(new Request(url, { cache: "reload" }));
        if (asset && asset.ok) await cache.put(url, asset);
      } catch {
        // Optional asset: the page still renders with whatever else was cached.
      }
    }),
  );
}

/** Drops the oldest static assets once the cache grows past its budget. */
async function trimAssetCache() {
  try {
    const cache = await caches.open(ASSET_CACHE);
    const cached = await cache.keys();
    const excess = cached.length - MAX_CACHED_ASSETS;
    if (excess <= 0) return;
    // `keys()` is in insertion order, so the oldest entries are trimmed first.
    await Promise.all(cached.slice(0, excess).map((request) => cache.delete(request)));
  } catch {
    // Cache storage unavailable (quota, private mode): nothing to trim.
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL_CACHE);
      const assets = await caches.open(ASSET_CACHE);
      // One request per entry, so a single missing optional file (a stale icon path, a 500 on
      // the offline page) can never block the install and strand the previous worker.
      await Promise.all(
        PRECACHE_URLS.map(async (url) => {
          try {
            const response = await fetch(new Request(url, { cache: "reload" }));
            if (!response || !response.ok) return;
            await shell.put(url, response.clone());
            if (url === OFFLINE_URL) await precacheDocumentAssets(assets, response);
          } catch {
            // Offline install: keep whatever did arrive.
          }
        }),
      );
      // Auto-update: take over as soon as this release is installed instead of waiting for
      // every tab to close. The page reacts through `controllerchange`.
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL_CACHE, ASSET_CACHE]);
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) =>
              OWNED_CACHE_PREFIXES.some((prefix) => key.startsWith(prefix)) && !keep.has(key),
          )
          .map((key) => caches.delete(key)),
      );
      await trimAssetCache();
      // Become the controller of already-open pages so they reload onto this release.
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  // Sent by the page when it finds a worker that finished installing but is still waiting.
  if (event.data && event.data.type === "SKIP_WAITING") {
    event.waitUntil(self.skipWaiting());
  }
});

/** Immutable, content-hashed build output: the cached copy is always the right copy. */
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && response.status === 200 && response.type === "basic") {
      const cache = await caches.open(ASSET_CACHE);
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    return Response.error();
  }
}

/**
 * Small precached app files. The manifest is rendered per request (it is localized), so it is
 * revalidated on every load and the precached copy is only the offline fallback.
 */
async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request);
  try {
    const response = await fetch(request);
    if (response && response.status === 200 && response.type === "basic") {
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    return cached || Response.error();
  }
}

/** Documents carry the signed-in user's data, so they are never stored. */
async function navigationResponse(request) {
  try {
    return await fetch(request);
  } catch {
    // Offline: only the shell page is cached, so there is nothing user-specific to serve.
    return (await caches.match(OFFLINE_URL)) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Other origins (Open Food Facts, map tiles) stay in the browser's HTTP cache.
  if (url.origin !== self.location.origin) return;
  // Per-user data: never intercepted, never stored.
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname === "/sw.js") return;

  if (request.mode === "navigate") {
    event.respondWith(navigationResponse(request));
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (PRECACHE_URLS.includes(url.pathname)) {
    event.respondWith(networkFirst(request));
  }
  // Everything else — RSC payloads for client-side navigation, `/_next/image`, share links —
  // goes straight to the network; none of it is safe to store or useful offline.
});

self.addEventListener("push", (event) => {
  let payload = { title: "NutriLens", body: "You have a nutrition reminder." };
  try {
    if (event.data) payload = { ...payload, ...event.data.json() };
  } catch {
    /* generic message */
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icon.svg",
      badge: "/icon.svg",
      data: { url: payload.url || "/home" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const target = event.notification.data?.url || "/home";
      const existing = clients.find((client) => new URL(client.url).pathname === target);
      return existing ? existing.focus() : self.clients.openWindow(target);
    }),
  );
});

