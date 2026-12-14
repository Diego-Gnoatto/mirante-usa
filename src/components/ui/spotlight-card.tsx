import * as React from "react";
import { cn } from "@/lib/utils";

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  spotlightColor?: string;
}

/**
 * Editorial Atelier elevated card with GPU-friendly border/transform hover.
 */
export function SpotlightCard({
  children,
  className,
  spotlightColor: _spotlightColor,
  ...props
}: SpotlightCardProps) {
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-[20px] border border-border-mirante bg-paper-elevated shadow-[0_2px_10px_-2px_rgba(11,31,58,0.05)] transition-[border-color,box-shadow,transform] duration-200 ease-out hover:border-gold-hairline hover:shadow-[0_14px_32px_-8px_rgba(11,31,58,0.08)]",
        className
      )}
      {...props}
    >
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
