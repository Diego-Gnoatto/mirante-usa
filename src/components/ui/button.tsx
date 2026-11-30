import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97]",
  {
    variants: {
      variant: {
        primary:
          "bg-[#0071E3] text-white hover:bg-[#005BBF] shadow-[0_2px_10px_-1px_rgba(0,113,227,0.34)]",
        navy:
          "bg-[#0B1F3A] text-white hover:bg-[#071529] shadow-[0_2px_10px_-1px_rgba(11,31,58,0.28)]",
        crimson:
          "bg-[#DC2626] text-white hover:bg-[#B91C1C] shadow-[0_2px_10px_-1px_rgba(220,38,38,0.28)]",
        secondary:
          "bg-white text-[#1D1D1F] border border-[#CBD5E1] hover:bg-[#F1F5F9] hover:border-[#94A3B8]",
        soft:
          "bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] hover:bg-[#DBEAFE]",
        ghost:
          "bg-transparent text-[#475569] hover:bg-[#F1F5F9] hover:text-[#1D1D1F]",
      },
      size: {
        sm: "h-8 px-3.5 text-xs",
        md: "h-10 px-4.5 text-sm",
        lg: "h-12 px-6 text-base",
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
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { buttonVariants };
