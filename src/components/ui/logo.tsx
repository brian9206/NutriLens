import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" className={cn("shrink-0", className)}>
      <rect width="512" height="512" rx="112" fill="#18181B" stroke="#262B32" strokeWidth="12" />
      <circle cx="256" cy="256" r="148" fill="#101214" stroke="#262B32" strokeWidth="10" />
      <path
        d="M256 154c-58 0-102 44-102 102s44 102 102 102c34 0 61-16 80-42-57-3-102-50-102-108 0-18 4-35 11-50-12-2-23-4-35-4Z"
        fill="#F59E0B"
      />
      <circle cx="301" cy="207" r="41" fill="#FBBF24" />
    </svg>
  );
}

export function BrandLogo({
  className,
  markClassName,
  wordmarkClassName,
}: {
  className?: string;
  markClassName?: string;
  wordmarkClassName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={cn("size-8 rounded-[0.6rem]", markClassName)} />
      <span
        className={cn(
          "font-display text-base font-extrabold leading-none tracking-tight text-ink",
          wordmarkClassName,
        )}
      >
        NutriLens
      </span>
    </span>
  );
}
