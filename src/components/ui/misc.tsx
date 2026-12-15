import type { HTMLAttributes, LabelHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-1.5 block font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-subtle", className)} {...props} />;
}

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("inline-flex items-center rounded-sm border border-hairline bg-raised px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-subtle", className)} {...props} />;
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
