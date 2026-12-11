import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// `public/sw.js` is plain JavaScript outside the TypeScript build, so it is executed here in a
// fake ServiceWorkerGlobalScope instead of being imported. Everything it relies on (`self`,
// `caches`, `fetch`, `Request`, `Response`) is injected, which also lets each test assert what
// the worker stored and what it left alone.

const ORIGIN = "https://nutrilens.test";
const SW_SOURCE = readFileSync(fileURLToPath(new URL("../public/sw.js", import.meta.url)), "utf8");

// The shell cache is named after the worker's constants, and `BUILD` is restamped on every build
// (`scripts/stamp-sw.mjs`), so read them back instead of pinning the tests to one release.
function workerConstant(name: string) {
  const match = new RegExp(`^const ${name} = "([^"]+)";$`, "m").exec(SW_SOURCE);
  if (!match) throw new Error(`public/sw.js has no ${name} constant`);
  return match[1];
}

const SHELL_CACHE = `nutrilens-shell-${workerConstant("VERSION")}-${workerConstant("BUILD")}`;
// A shell cache left by an earlier release: same shape, a different build.
const STALE_SHELL_CACHE = `nutrilens-shell-${workerConstant("VERSION")}-stale`;

class FakeRequest {
  readonly url: string;
  readonly mode: string;
  readonly cache: string;
  readonly method = "GET";

  constructor(input: string | FakeRequest, init: { cache?: string; mode?: string } = {}) {
    const href = typeof input === "string" ? input : input.url;
    this.url = new URL(href, ORIGIN).toString();
    this.mode = init.mode ?? (typeof input === "string" ? "cors" : input.mode);
    this.cache = init.cache ?? "default";
  }
}

class FakeResponse {
  readonly ok: boolean;
  readonly status: number;
  readonly type = "basic";
  readonly headers: { get(name: string): string | null };
  private readonly body: string;
  private readonly contentType: string;

  constructor(body = "", { status = 200, contentType = "text/html; charset=utf-8" } = {}) {
    this.body = body;
    this.status = status;
    this.contentType = contentType;
    this.ok = status >= 200 && status < 300;
    this.headers = {
      get: (name) => (name.toLowerCase() === "content-type" ? contentType : null),
    };
  }

  static error() {
    return new FakeResponse("", { status: 0 });
  }

  clone() {
    return new FakeResponse(this.body, { status: this.status, contentType: this.contentType });
  }

  async text() {
    return this.body;
  }
}


class FakeCache {
  readonly entries = new Map<string, FakeResponse>();

  private key(request: string | FakeRequest) {
    return new FakeRequest(request).url;
  }

  async put(request: string | FakeRequest, response: FakeResponse) {
    this.entries.set(this.key(request), response);
  }

  async match(request: string | FakeRequest) {
    return this.entries.get(this.key(request));
  }

  async keys() {
    return [...this.entries.keys()].map((url) => new FakeRequest(url));
  }

  async delete(request: string | FakeRequest) {
    return this.entries.delete(this.key(request));
  }
}

class FakeCacheStorage {
  readonly stores = new Map<string, FakeCache>();

  async open(name: string) {
    let cache = this.stores.get(name);
    if (!cache) {
      cache = new FakeCache();
      this.stores.set(name, cache);
    }
    return cache;
  }

  async keys() {
    return [...this.stores.keys()];
  }

  async delete(name: string) {
    return this.stores.delete(name);
  }

  async match(request: string | FakeRequest) {
    for (const cache of this.stores.values()) {
      const hit = await cache.match(request);
      if (hit) return hit;
    }
    return undefined;
  }

  /** Test helper: every URL stored in a cache, in insertion order. */
  urls(name: string): string[] {
    return [...(this.stores.get(name)?.entries.keys() ?? [])];
  }
}

type SwEvent = {
  request?: FakeRequest;
  data?: { type?: string };
  waitUntil?: (promise: Promise<unknown>) => void;
  respondWith?: (response: Promise<FakeResponse>) => void;
};

type FetchImpl = (request: FakeRequest) => Promise<FakeResponse>;

function createWorker(fetchImpl: FetchImpl) {
  const caches = new FakeCacheStorage();
  const handlers = new Map<string, (event: SwEvent) => void>();
  const fetched: string[] = [];
  const calls: string[] = [];

  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, handler: (event: SwEvent) => void) => {
      handlers.set(type, handler);
    },
    skipWaiting: async () => {
      calls.push("skipWaiting");
    },
    clients: {
      claim: async () => {
        calls.push("claim");
      },
      matchAll: async () => [],
      openWindow: async () => undefined,
    },
    registration: { showNotification: async () => undefined },
  };

  const fetchShim = (request: FakeRequest) => {
    fetched.push(request.url);
    return fetchImpl(request);
  };

  // The worker is a classic script (`self.addEventListener(...)`), so running its source with
  // the browser globals as parameters is enough to exercise it.
  new Function("self", "caches", "fetch", "Request", "Response", SW_SOURCE)(
    self,
    caches,
    fetchShim,
    FakeRequest,
    FakeResponse,
  );

  async function dispatch(type: string, event: SwEvent) {
    const handler = handlers.get(type);
    if (!handler) throw new Error(`no ${type} handler`);
    const pending: Promise<unknown>[] = [];
    handler({ ...event, waitUntil: (promise) => pending.push(promise) });
    await Promise.all(pending);
  }

  async function navigate(url: string): Promise<FakeResponse> {
    const responded: Promise<FakeResponse>[] = [];
    await dispatch("fetch", {
      request: new FakeRequest(url, { mode: "navigate" }),
      respondWith: (response) => responded.push(response),
    });
    if (!responded[0]) throw new Error(`navigation to ${url} was not intercepted`);
    return responded[0];
  }

  /** Resolves to null when the worker deliberately left the request to the browser. */
  async function intercept(request: FakeRequest): Promise<FakeResponse | null> {
    const responded: Promise<FakeResponse>[] = [];
    await dispatch("fetch", { request, respondWith: (response) => responded.push(response) });
    return responded[0] ?? null;
  }

  return {
    caches,
    fetched,
    calls,
    install: () => dispatch("install", {}),
    activate: () => dispatch("activate", {}),
    message: (data: { type?: string }) => dispatch("message", { data }),
    navigate,
    intercept,
  };
}

const OFFLINE_HTML = `<!doctype html><html><head>
<link rel="stylesheet" href="/_next/static/css/app.css">
<script src="/_next/static/chunks/app.js" async></script>
</head><body>You&apos;re offline</body></html>`;

function healthyFetch(request: FakeRequest) {
  if (request.url.endsWith("/offline")) return Promise.resolve(new FakeResponse(OFFLINE_HTML));
  if (request.url.includes("/_next/static/")) {
    return Promise.resolve(new FakeResponse("", { contentType: "text/javascript" }));
  }
  if (request.url.endsWith("/diary")) return Promise.resolve(new FakeResponse("<html>diary</html>"));
  return Promise.resolve(new FakeResponse("ok", { contentType: "application/json" }));
}

const offlineFetch: FetchImpl = () => Promise.reject(new TypeError("Failed to fetch"));

describe("service worker install", () => {
  it("precaches the offline page, the app files and the chunks that page needs", async () => {
    const worker = createWorker(healthyFetch);
    await worker.install();

    expect(worker.caches.urls(SHELL_CACHE)).toEqual([
      `${ORIGIN}/offline`,
      `${ORIGIN}/manifest.webmanifest`,
      `${ORIGIN}/icon.svg`,
      `${ORIGIN}/icon-maskable.svg`,
    ]);
    // Without its build chunks the cached document renders unstyled and unhydrated offline.
    expect(worker.caches.urls("nutrilens-assets")).toEqual([
      `${ORIGIN}/_next/static/css/app.css`,
      `${ORIGIN}/_next/static/chunks/app.js`,
    ]);
    expect(worker.calls).toContain("skipWaiting");
  });

  it("still installs when an optional asset cannot be fetched", async () => {
    const worker = createWorker((request) =>
      request.url.endsWith("/icon.svg") || request.url.endsWith("/icon-maskable.svg")
        ? Promise.reject(new TypeError("Failed to fetch"))
        : healthyFetch(request),
    );

    await worker.install();

    expect(worker.caches.urls(SHELL_CACHE)).toEqual([
      `${ORIGIN}/offline`,
      `${ORIGIN}/manifest.webmanifest`,
    ]);
    expect(worker.calls).toContain("skipWaiting");
  });
});

describe("service worker fetch", () => {
  it("prefers the network for navigations and stores no documents", async () => {
    const worker = createWorker(healthyFetch);
    await worker.install();

    const response = await worker.navigate(`${ORIGIN}/diary`);

    expect(await response.text()).toBe("<html>diary</html>");
    // A document carries diary data, so it must never be stored.
    expect(worker.caches.urls(SHELL_CACHE)).not.toContain(`${ORIGIN}/diary`);
  });

  it("falls back to the offline page when a navigation cannot reach the server", async () => {
    const worker = createWorker((request) =>
      request.url.endsWith("/offline") ? healthyFetch(request) : offlineFetch(request),
    );
    await worker.install();

    const response = await worker.navigate(`${ORIGIN}/home`);

    expect(await response.text()).toContain("offline");
  });

  it("never intercepts per-user API traffic, other origins, or RSC payloads", async () => {
    const worker = createWorker(healthyFetch);

    expect(await worker.intercept(new FakeRequest(`${ORIGIN}/api/dashboard`))).toBeNull();
    expect(await worker.intercept(new FakeRequest(`${ORIGIN}/api/media/abc123`))).toBeNull();
    expect(
      await worker.intercept(new FakeRequest("https://world.openfoodfacts.org/api/v2/product/1")),
    ).toBeNull();
    expect(await worker.intercept(new FakeRequest(`${ORIGIN}/diary?_rsc=abc`))).toBeNull();
  });

  it("serves content-hashed build output cache-first", async () => {
    const worker = createWorker((request) =>
      Promise.resolve(new FakeResponse(`js:${request.url}`)),
    );
    const request = new FakeRequest(`${ORIGIN}/_next/static/chunks/app.js`);

    const first = await worker.intercept(request);
    const second = await worker.intercept(request);

    expect(await first?.text()).toBe(`js:${ORIGIN}/_next/static/chunks/app.js`);
    expect(await second?.text()).toBe(await first?.text());
    const hits = worker.fetched.filter((url) => url.endsWith("/_next/static/chunks/app.js"));
    expect(hits).toHaveLength(1);
  });

  it("revalidates the localized manifest and keeps the cached copy for offline use", async () => {
    const worker = createWorker(healthyFetch);
    await worker.install();

    const response = await worker.intercept(new FakeRequest(`${ORIGIN}/manifest.webmanifest`));

    expect(await response?.text()).toBe("ok");
    // One fetch during install, one when the browser re-reads the manifest.
    const hits = worker.fetched.filter((url) => url.endsWith("/manifest.webmanifest"));
    expect(hits).toHaveLength(2);
  });
});

describe("service worker activate", () => {
  it("drops the previous release's shell but keeps build output and private caches", async () => {
    const worker = createWorker(healthyFetch);
    await worker.install();
    // Caches left behind by an older release, and one owned by the account screen.
    const oldShell = await worker.caches.open(STALE_SHELL_CACHE);
    await oldShell.put(`${ORIGIN}/offline`, new FakeResponse("old"));
    const privateCache = await worker.caches.open("nutrilens-private-records");
    await privateCache.put(`${ORIGIN}/x`, new FakeResponse("mine"));
    const assets = await worker.caches.open("nutrilens-assets");
    await assets.put(`${ORIGIN}/_next/static/chunks/old.js`, new FakeResponse("old"));

    await worker.activate();

    expect(worker.caches.stores.has(STALE_SHELL_CACHE)).toBe(false);
    expect(worker.caches.stores.has("nutrilens-private-records")).toBe(true);
    expect(worker.caches.urls(SHELL_CACHE)).toContain(`${ORIGIN}/offline`);
    expect(worker.caches.urls("nutrilens-assets")).toContain(
      `${ORIGIN}/_next/static/chunks/old.js`,
    );
    expect(worker.calls).toContain("claim");
  });

  it("skips waiting when the page asks it to take over", async () => {
    const worker = createWorker(healthyFetch);

    await worker.message({ type: "SKIP_WAITING" });

    expect(worker.calls).toContain("skipWaiting");
  });
});


