"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";

/**
 * Clicking the photo opens it full-size in an overlay. Both the thumbnail and the overlay use a
 * plain <img> with the real URL and no context-menu suppression, so right-click → copy image
 * address keeps working in the browser.
 */
export function PhotoLightbox({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("scanDetail.viewPhoto")}
        className={cn("block size-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/70", className)}
      >
        <img src={src} alt={alt} className="size-full object-cover" />
      </button>
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={t("scanDetail.viewPhoto")}
            onClick={() => setOpen(false)}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("scanDetail.closePhoto")}
              className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-zinc-950/80 text-zinc-200 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/70"
            >
              <X className="size-5" />
            </button>
            <img
              src={src}
              alt={alt}
              onClick={(event) => event.stopPropagation()}
              className="max-h-[90vh] max-w-full rounded-lg object-contain"
            />
          </div>,
          document.body,
        )}
    </>
  );
}
