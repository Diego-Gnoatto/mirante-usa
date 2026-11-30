import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full font-semibold leading-none transition-colors duration-150",
  {
    variants: {
      variant: {
        default: "bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0] px-2.5 py-1 text-xs",
        brand: "bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] px-2.5 py-1 text-xs",
        emerald: "bg-[#ECFDF5] text-[#00875A] border border-[#A7F3D0] px-2.5 py-1 text-xs",
        crimson: "bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] px-2.5 py-1 text-xs",
        outline: "bg-white text-[#1D1D1F] border border-[#CBD5E1] px-2.5 py-1 text-xs",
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
    A: "bg-[#00875A] text-white",
    B: "bg-[#1D4ED8] text-white",
    C: "bg-[#D97706] text-white",
    D: "bg-[#DC2626] text-white",
  };
  const sizeClasses = {
    sm: "h-8 w-8 text-sm rounded-[9px]",
    md: "h-11 w-11 text-lg rounded-[12px]",
    lg: "h-14 w-14 text-2xl rounded-[14px]",
  };

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-extrabold tracking-tight select-none font-sans shadow-[0_2px_8px_rgba(11,31,58,0.14)]",
        tierColors[letter] ?? "bg-[#64748B] text-white",
        sizeClasses[size],
        className
      )}
      aria-label={`Nota geral ${display}`}
      title="Nota Geral MiranteUSA (A+ a D-)"
    >
      {display}
    </span>
  );
}
