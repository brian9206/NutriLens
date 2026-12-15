import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const variants = cva(
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-md border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "border-accent bg-accent text-canvas hover:border-amber-300 hover:bg-amber-300",
        secondary: "border-hairline bg-raised text-ink hover:border-accent/40 hover:bg-raised/80",
        outline: "border-hairline bg-transparent text-ink hover:border-accent/40 hover:bg-raised",
        ghost: "border-transparent text-subtle hover:bg-raised hover:text-ink",
        destructive: "border-red-500/25 bg-red-500/10 text-red-300 hover:bg-red-500/20",
      },
      size: {
        default: "h-10 px-3.5",
        sm: "h-8 min-h-8 px-2.5 text-xs",
        lg: "h-11 px-5 text-sm",
        icon: "size-10 p-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof variants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", asChild, children, ...props }, ref) => {
    const classes = cn(variants({ variant, size }), className);
    if (asChild && React.isValidElement(children)) {
      return React.cloneElement(children as React.ReactElement<{ className?: string }>, {
        className: cn(classes, (children.props as { className?: string }).className),
      });
    }
    return <button ref={ref} type={type} className={classes} {...props}>{children}</button>;
  },
);
Button.displayName = "Button";
