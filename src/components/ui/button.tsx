import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[8px] text-sm font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-140 ease-[cubic-bezier(0.23,1,0.32,1)] select-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97]",
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-primary-foreground hover:bg-[var(--color-brand-hover)] shadow-[0_1px_2px_rgba(15,23,42,0.14)]",
        navy:
          "bg-[#0F172A] text-white hover:bg-[#1E293B] shadow-[0_1px_2px_rgba(15,23,42,0.18)]",
        crimson:
          "bg-[#B91C1C] text-white hover:bg-[#991B1B]",
        secondary:
          "bg-card text-foreground border border-border hover:bg-muted hover:border-[var(--color-border-strong)]",
        soft:
          "bg-secondary text-secondary-foreground border border-[var(--color-brand-muted)] hover:bg-secondary/80",
        ghost:
          "bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
      },
      size: {
        sm: "h-9 px-3.5 text-xs",
        md: "h-10 px-4.5 text-sm",
        lg: "h-11 px-6 text-base",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  ref?: React.Ref<HTMLButtonElement>;
}

export function Button({ className, variant, size, ref, ...props }: ButtonProps) {
  return (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { buttonVariants };
