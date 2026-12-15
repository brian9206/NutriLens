import type { HTMLAttributes, InputHTMLAttributes, LabelHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block text-[12px] font-medium uppercase tracking-[0.14em] text-subtle", className)} {...props} />;
}

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex items-center rounded-sm border border-hairline bg-raised px-1.5 py-0.5 text-[12px] font-medium uppercase tracking-wider text-subtle", className)} {...props} />;
}

export function Switch({
  className,
  checked,
  disabled,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "role" | "checked"> & { checked: boolean }) {
  return (
    <span className={cn("relative inline-flex h-6 w-11 shrink-0 items-center", className)}>
      <input
        type="checkbox"
        role="switch"
        aria-checked={checked}
        checked={checked}
        disabled={disabled}
        className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer appearance-none rounded-full opacity-0 disabled:cursor-not-allowed"
        {...props}
      />
      <span
        className={cn(
          "h-6 w-11 rounded-full border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent/60 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-panel peer-disabled:opacity-50",
          checked ? "border-accent/60 bg-accent/30" : "border-hairline bg-raised",
        )}
      />
      <span
        className={cn(
          "pointer-events-none absolute left-1 top-1 size-4 rounded-full transition-transform",
          checked ? "translate-x-5 bg-accent" : "translate-x-0 bg-subtle",
          disabled && "opacity-50",
        )}
      />
    </span>
  );
}

export function Progress({ value, className, indicatorClassName }: { value: number; className?: string; indicatorClassName?: string }) {
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-hairline", className)} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
      <div className={cn("h-full rounded-full bg-accent transition-[width]", indicatorClassName)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-raised", className)} />;
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-hairline px-6 py-10 text-center">
      {icon && <div className="mx-auto mb-3 grid size-10 place-items-center rounded-md border border-hairline bg-raised text-subtle">{icon}</div>}
      <p className="font-display font-semibold text-ink">{title}</p>
      <p className="mt-1 text-sm text-subtle">{description}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
