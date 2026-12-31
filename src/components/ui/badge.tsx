import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-[var(--radius-sm)] px-2 py-0.5 text-[12px] font-medium leading-tight border",
  {
    variants: {
      variant: {
        neutral:
          "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]",
        accent:
          "border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--accent-text)]",
        success:
          "border-[#bbf7d0] bg-[var(--status-success-bg)] text-[var(--status-success-text)]",
        warning:
          "border-[#fde68a] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]",
        danger:
          "border-[#fecaca] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function Surface({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]",
        className
      )}
      {...props}
    />
  );
}
