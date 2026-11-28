import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full font-semibold leading-none transition-colors duration-150",
  {
    variants: {
      variant: {
        default: "bg-[#f3f1eb] text-[#4f5962] border border-[#e0ded8] px-2.5 py-1 text-xs",
        brand: "bg-[#e8f5ec] text-[#177333] border border-[#bfe3ca] px-2.5 py-1 text-xs",
        outline: "bg-white text-[#1f2428] border border-[#c8c4ba] px-2.5 py-1 text-xs",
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
    A: "bg-[#177333] text-white",
    B: "bg-[#65a30d] text-white",
    C: "bg-[#d97706] text-white",
    D: "bg-[#dc2626] text-white",
  };
  const sizeClasses = {
    sm: "h-8 w-8 text-sm rounded-[8px]",
    md: "h-11 w-11 text-lg rounded-[10px]",
    lg: "h-14 w-14 text-2xl rounded-[12px]",
  };

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-extrabold tracking-tight select-none font-[var(--font-display)] shadow-[0_2px_6px_rgba(31,36,40,0.12)]",
        tierColors[letter] ?? "bg-[#64748b] text-white",
        sizeClasses[size],
        className
      )}
      aria-label={`Nota geral ${display}`}
      title="Nota Geral NicheEdu (A+ a D-)"
    >
      {display}
    </span>
  );
}
