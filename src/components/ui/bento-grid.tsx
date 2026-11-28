import * as React from "react";
import { cn } from "@/lib/utils";
import { SpotlightCard } from "./spotlight-card";

export function BentoGrid({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 md:grid-cols-4 auto-rows-[minmax(190px,auto)] grid-flow-dense gap-4",
        className
      )}
    >
      {children}
    </div>
  );
}

export function BentoGridItem({
  className,
  title,
  description,
  header,
  icon,
  href,
  ctaLabel = "Explorar",
}: {
  className?: string;
  title: string;
  description: string;
  header?: React.ReactNode;
  icon?: React.ReactNode;
  href: string;
  ctaLabel?: string;
}) {
  return (
    <SpotlightCard className={cn("flex flex-col justify-between", className)}>
      <a
        href={href}
        className="flex h-full flex-col justify-between p-6 focus-visible:outline-none"
      >
        {header && (
          <div className="mb-4 overflow-hidden rounded-[12px] border border-[#e0ded8]/80 bg-[#f8f7f4]">
            {header}
          </div>
        )}
        <div className="mt-auto flex flex-col gap-2">
          {icon && (
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#e8f5ec] text-[#177333]">
              {icon}
            </div>
          )}
          <h3 className="font-[var(--font-display)] text-lg font-bold tracking-tight text-[#1f2428] group-hover:text-[#177333] transition-colors duration-150">
            {title}
          </h3>
          <p className="text-sm leading-relaxed text-[#4f5962]">{description}</p>
          <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#177333]">
            {ctaLabel}
            <span
              aria-hidden="true"
              className="transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-1"
            >
              →
            </span>
          </span>
        </div>
      </a>
    </SpotlightCard>
  );
}
