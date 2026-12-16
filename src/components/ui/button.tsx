import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8860B] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97]",
  {
    variants: {
      variant: {
        primary:
          "bg-[#0B1F3A] text-[#F7F5F0] hover:bg-[#071529] shadow-[0_2px_10px_-1px_rgba(11,31,58,0.28)]",
        navy:
          "bg-[#0B1F3A] text-[#F7F5F0] hover:bg-[#071529] shadow-[0_2px_10px_-1px_rgba(11,31,58,0.28)]",
        crimson:
          "bg-[#991B1B] text-white hover:bg-[#7F1D1D] shadow-[0_2px_10px_-1px_rgba(153,27,27,0.28)]",
        secondary:
          "bg-white text-[#0B1F3A] border border-[#D4CCB9] hover:bg-[#EFECE4] hover:border-[#B8860B]",
        soft:
          "bg-[#EFECE4] text-[#7A5600] border border-[#B8860B] hover:bg-[#E5E0D5]",
        ghost:
          "bg-transparent text-[#334155] hover:bg-[#EFECE4] hover:text-[#0B1F3A]",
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
