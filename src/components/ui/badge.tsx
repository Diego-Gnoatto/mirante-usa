import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full font-semibold leading-none transition-colors duration-150",
  {
    variants: {
      variant: {
        default: "bg-[#eff3f0] text-[#475560] border border-[#dbe2dd] px-2.5 py-1 text-xs",
        brand: "bg-[#e6f4ed] text-[#0f814d] border border-[#bce3cf] px-2.5 py-1 text-xs",
        outline: "bg-white text-[#111c24] border border-[#bec9c2] px-2.5 py-1 text-xs",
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
    A: "bg-[#0f814d] text-white",
    B: "bg-[#5a9616] text-white",
    C: "bg-[#d98207] text-white",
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
        "inline-flex shrink-0 items-center justify-center font-extrabold tracking-tight select-none font-[var(--font-display)] shadow-[0_2px_6px_rgba(17,28,36,0.12)]",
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
