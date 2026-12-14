"use client";

import { useEffect } from "react";

// Auto-update policy for the service worker (`public/sw.js`).
//
// `sw.js` activates a new release as soon as it finishes installing (skipWaiting) and claims
// the pages that are already open (clients.claim). That only helps if the browser actually
// fetches the new script: it re-checks `/sw.js` on a hard navigation and throttles those checks
// to roughly once a day, so an installed PWA that is never fully reloaded would keep running an
// old build for days. This component closes that gap by also asking for an update on a timer,
// when the app returns to the foreground, and when connectivity comes back.
//
// The reload waits until the page is hidden: every write in NutriLens is a user action in
// flight (a multi-megabyte scan upload, a half-filled diary form), and reloading mid-submit
// would lose it. A hidden tab reloads immediately — on mobile that is the moment the user
// switches away — so the app is already on the new build when it is reopened, while a tab that
// stays visible keeps working until it is next backgrounded.

const SW_URL = "/sw.js";
// Matches the browser's own update cadence closely enough to pick up a deploy during a session.
const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;
// `online` and `visibilitychange` can fire together; one update() per minute is plenty.
const UPDATE_CHECK_MIN_GAP_MS = 60 * 1000;

export function PwaRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    // `next dev` never stamps `sw.js` (`npm run build` does) and serves build output from memory,
    // while the worker answers `/_next/static/` cache-first: registering there would let a
    // previous build's chunks outlive the code being edited. Dev opts out entirely, and
    // unregisters whatever a production run on the same origin left behind.
    if (process.env.NODE_ENV === "development") {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((item) => item.unregister())))
        .catch(() => undefined);
      return;
    }

    // Only a page that was already controlled can receive an *update*: the first install also
    // fires `controllerchange` when it claims this page, and reloading there would be a wasted
    // round trip on every first visit.
    const controlledOnLoad = Boolean(navigator.serviceWorker.controller);
    let registration: ServiceWorkerRegistration | undefined;
    let interval: ReturnType<typeof setInterval> | undefined;
    let lastCheck = 0;
    let reloading = false;
    let updatePending = false;

    function reloadOnce() {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    }

    function applyUpdate() {
      if (!controlledOnLoad || reloading) return;
      if (document.visibilityState === "hidden") reloadOnce();
      else updatePending = true;
    }

    function checkForUpdate() {
      if (!registration) return;
      const now = Date.now();
      if (now - lastCheck < UPDATE_CHECK_MIN_GAP_MS) return;
      lastCheck = now;
      // Rejects when the device is offline; the next `online` or foreground event retries.
      registration.update().catch(() => undefined);
    }

    // A worker that finished installing while an earlier page was open is holding the old
    // build in place; tell it to take over so `controllerchange` can run above.
    function activateWaiting(active: ServiceWorkerRegistration) {
      if (active.waiting && navigator.serviceWorker.controller) {
        active.waiting.postMessage({ type: "SKIP_WAITING" });
      }
    }

    function watchInstalling(active: ServiceWorkerRegistration) {
      const installing = active.installing;
      if (!installing) {
        activateWaiting(active);
        return;
      }
      installing.addEventListener("statechange", () => {
        if (installing.state === "installed") activateWaiting(active);
      });
    }

    function onVisibilityChange() {
      if (document.visibilityState === "hidden") {
        if (updatePending) reloadOnce();
        return;
      }
      checkForUpdate();
    }

    navigator.serviceWorker.addEventListener("controllerchange", applyUpdate);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", checkForUpdate);

    navigator.serviceWorker
      .register(SW_URL, { scope: "/", updateViaCache: "none" })
      .then((registered) => {
        registration = registered;
        activateWaiting(registered);
        registered.addEventListener("updatefound", () => watchInstalling(registered));
        interval = setInterval(() => {
          if (document.visibilityState === "visible") checkForUpdate();
        }, UPDATE_CHECK_INTERVAL_MS);
      })
      .catch(() => undefined);

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", applyUpdate);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", checkForUpdate);
      if (interval) clearInterval(interval);
    };
  }, []);

  return null;
}

