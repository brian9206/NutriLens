import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "flex h-10 w-full rounded-md border border-hairline bg-raised px-3 text-sm text-ink outline-none placeholder:text-faint focus:border-accent/60 focus:ring-1 focus:ring-accent/30 disabled:opacity-50",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "flex min-h-24 w-full rounded-md border border-hairline bg-raised px-3 py-2 text-sm text-ink outline-none placeholder:text-faint focus:border-accent/60 focus:ring-1 focus:ring-accent/30",
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = "Textarea";
