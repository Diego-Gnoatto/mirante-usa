"use client";

import * as React from "react";
import * as RechartsPrimitive from "recharts";
import { cn } from "@/lib/utils";

// ─── Chart Config ────────────────────────────────────────────────────────────

export type ChartConfig = {
  [k in string]: {
    label?: React.ReactNode;
    icon?: React.ComponentType;
    color?: string;
  };
};

type ChartContextProps = {
  config: ChartConfig;
};

const ChartContext = React.createContext<ChartContextProps | null>(null);

function useChart() {
  const context = React.useContext(ChartContext);
  if (!context) throw new Error("useChart must be used within a <ChartContainer />");
  return context;
}

// ─── ChartContainer ───────────────────────────────────────────────────────────

const ChartContainer = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<"div"> & {
    config: ChartConfig;
    children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>["children"];
  }
>(({ id, className, children, config, ...props }, ref) => {
  const uniqueId = React.useId();
  const chartId = `chart-${id ?? uniqueId.replace(/:/g, "")}`;

  const style = React.useMemo(() => {
    const vars: Record<string, string> = {};
    for (const [key, value] of Object.entries(config)) {
      if (value.color) vars[`--color-${key}`] = value.color;
    }
    return vars as React.CSSProperties;
  }, [config]);

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        data-chart={chartId}
        ref={ref}
        className={cn("block w-full min-w-0 text-xs", className)}
        style={style}
        {...props}
      >
        <RechartsPrimitive.ResponsiveContainer width="100%" height="100%" minWidth={180} minHeight={180}>
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
});
ChartContainer.displayName = "ChartContainer";

// ─── ChartTooltip ─────────────────────────────────────────────────────────────

const ChartTooltip = RechartsPrimitive.Tooltip;

// Explicit tooltip payload type (recharts v3 compatible)
type TooltipPayloadItem = {
  name?: string | number;
  dataKey?: string | number;
  value?: string | number | (string | number)[];
  fill?: string;
  stroke?: string;
  color?: string;
  payload?: Record<string, unknown>;
};

type ChartTooltipContentProps = {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
  className?: string;
  hideLabel?: boolean;
  hideIndicator?: boolean;
  indicator?: "line" | "dot" | "dashed";
  nameKey?: string;
  formatter?: (
    value: string | number | (string | number)[],
    name: string,
    item: TooltipPayloadItem,
    index: number,
    payload: TooltipPayloadItem[]
  ) => React.ReactNode | [React.ReactNode, React.ReactNode];
};

const ChartTooltipContent = React.forwardRef<HTMLDivElement, ChartTooltipContentProps>(
  (
    {
      active,
      payload,
      className,
      indicator = "dot",
      hideLabel = false,
      hideIndicator = false,
      label,
      formatter,
      nameKey,
    },
    ref
  ) => {
    const { config } = useChart();

    if (!active || !payload?.length) return null;

    return (
      <div
        ref={ref}
        className={cn(
          "grid min-w-[8rem] items-start gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs shadow-[0_4px_20px_rgba(11,31,58,0.1)]",
          className
        )}
      >
        {!hideLabel && label !== undefined && (
          <p className="font-medium text-[#0B1F3A]">{label}</p>
        )}
        <div className="grid gap-1">
          {payload.map((item, idx) => {
            const rawKey = nameKey
              ? String(item[nameKey as keyof typeof item] ?? "")
              : String(item.name ?? item.dataKey ?? "value");
            const itemConfig = config[rawKey] ?? {};
            const indicatorColor =
              itemConfig.color ?? item.fill ?? item.stroke ?? item.color;
            const displayValue = item.value;
            const displayLabel = itemConfig.label ?? rawKey;

            const rendered = formatter && displayValue !== undefined
              ? formatter(displayValue, rawKey, item, idx, payload)
              : null;

            return (
              <div key={idx} className="flex w-full flex-wrap items-center gap-2">
                {!hideIndicator && indicator === "dot" && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: indicatorColor }}
                  />
                )}
                {!hideIndicator && indicator === "line" && (
                  <span
                    className="h-0.5 w-4 shrink-0"
                    style={{ backgroundColor: indicatorColor }}
                  />
                )}
                {rendered ? (
                  Array.isArray(rendered) ? (
                    <>
                      <span className="text-[#64748B]">{rendered[1]}</span>
                      <span className="ml-auto font-mono font-bold tabular-nums text-[#0B1F3A]">
                        {rendered[0]}
                      </span>
                    </>
                  ) : (
                    <span className="text-[#64748B]">{rendered}</span>
                  )
                ) : (
                  <>
                    <span className="text-[#64748B]">{displayLabel}</span>
                    <span className="ml-auto font-mono font-bold tabular-nums text-[#0B1F3A]">
                      {String(displayValue ?? "")}
                    </span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);
ChartTooltipContent.displayName = "ChartTooltipContent";

// ─── ChartLegend ──────────────────────────────────────────────────────────────

const ChartLegend = RechartsPrimitive.Legend;

type LegendPayloadItem = {
  value?: string | number;
  dataKey?: string | number;
  color?: string;
};

type ChartLegendContentProps = React.ComponentProps<"div"> & {
  payload?: LegendPayloadItem[];
  nameKey?: string;
};

const ChartLegendContent = React.forwardRef<HTMLDivElement, ChartLegendContentProps>(
  ({ className, payload, nameKey }, ref) => {
    const { config } = useChart();
    if (!payload?.length) return null;

    return (
      <div ref={ref} className={cn("flex items-center justify-center gap-4", className)}>
        {payload.map((item, idx) => {
          const key = nameKey
            ? String(item[nameKey as keyof typeof item] ?? "")
            : String(item.dataKey ?? item.value ?? idx);
          const itemConfig = config[key] ?? {};
          return (
            <div key={key} className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: itemConfig.color ?? item.color }}
              />
              <span className="text-[#64748B]">{itemConfig.label ?? item.value}</span>
            </div>
          );
        })}
      </div>
    );
  }
);
ChartLegendContent.displayName = "ChartLegendContent";

export {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
};
