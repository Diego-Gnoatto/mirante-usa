import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-[6px] font-semibold leading-none transition-colors duration-140",
  {
    variants: {
      variant: {
        default: "bg-muted text-muted-foreground border border-border px-2.5 py-1 text-xs",
        brand:
          "bg-secondary text-secondary-foreground border border-[var(--color-brand-muted)] px-2.5 py-1 text-xs",
        emerald:
          "bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] px-2.5 py-1 text-xs dark:bg-[#064E3B]/40 dark:text-[#6EE7B7] dark:border-[#059669]/40",
        crimson:
          "bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] px-2.5 py-1 text-xs",
        outline: "bg-card text-foreground border border-border px-2.5 py-1 text-xs",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function GradeBadge({
  grade,
  size = "md",
  className,
}: {
  grade: string | null | undefined;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const display = grade?.trim() || "N/D";
  const letter = display.charAt(0).toUpperCase();
  const tierColors: Record<string, string> = {
    A: "bg-[#047857] text-white",
    B: "bg-[#1E40AF] text-white",
    C: "bg-[#B45309] text-white",
    D: "bg-[#B91C1C] text-white",
  };
  const sizeClasses = {
    sm: "h-8 w-8 text-sm rounded-[6px]",
    md: "h-11 w-11 text-lg rounded-[8px]",
    lg: "h-14 w-14 text-2xl rounded-[10px]",
  };

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-mono font-extrabold tracking-tight select-none shadow-[var(--shadow-xs)]",
        tierColors[letter] ?? "bg-[#475569] text-white",
        sizeClasses[size],
        className
      )}
      aria-label={`Nota geral ${display}`}
      title="Boletim MiranteUSA (A+ a D-)"
    >
      {display}
    </span>
  );
}
