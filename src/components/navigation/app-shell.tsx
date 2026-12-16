"use client";

import { useSyncExternalStore, type CSSProperties } from "react";
import { AppNav } from "./app-nav";

const STORAGE_KEY = "nutrilens:sidebar-collapsed";
const SYNC_EVENT = "nutrilens:sidebar-sync";
const COLLAPSED_WIDTH = "4rem";
const EXPANDED_WIDTH = "15rem";
const DESKTOP_QUERY = "(min-width: 1024px)";

function readCollapsed(): boolean {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === "true" || stored === "false") return stored === "true";
  return !window.matchMedia(DESKTOP_QUERY).matches;
}

function subscribe(callback: () => void) {
  const media = window.matchMedia(DESKTOP_QUERY);
  window.addEventListener("storage", callback);
  window.addEventListener(SYNC_EVENT, callback);
  media.addEventListener("change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SYNC_EVENT, callback);
    media.removeEventListener("change", callback);
  };
}

function getServerSnapshot(): null {
  return null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const collapsed = useSyncExternalStore<boolean | null>(
    subscribe,
    readCollapsed,
    getServerSnapshot,
  );

  function toggle() {
    const next = !(collapsed ?? readCollapsed());
    window.localStorage.setItem(STORAGE_KEY, String(next));
    window.dispatchEvent(new Event(SYNC_EVENT));
  }

  const style =
    collapsed === null
      ? undefined
      : ({ "--sidebar-w": collapsed ? COLLAPSED_WIDTH : EXPANDED_WIDTH } as CSSProperties);

  return (
    <div className="md:[--sidebar-w:4rem] lg:[--sidebar-w:15rem]" style={style}>
      <main
        id="main"
        className="min-h-dvh pb-20 md:pb-0 md:pl-[var(--sidebar-w)] md:transition-[padding-left] md:duration-200 md:ease-out"
      >
        {children}
      </main>
      <AppNav collapsed={collapsed} onToggle={toggle} />
    </div>
  );
}
