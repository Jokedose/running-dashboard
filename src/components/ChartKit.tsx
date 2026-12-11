import type { ReactNode } from "react";
import { Tooltip } from "recharts";

export const chartColors = {
  ink: "#2b2820",
  muted: "#8d8678",
  grid: "#e8e3d9",
  primary: "#4f8a78",
  primarySoft: "#e7efe9",
  accent: "#b0593f",
  blue: "#6f93b0",
  blueSoft: "#dde6ec",
  amber: "#b8924c",
  brown: "#8a7a5c",
} as const;

export const chartMargin = { top: 14, right: 14, bottom: 0, left: -12 };

export const chartAxis = {
  axisLine: false,
  tickLine: false,
  tick: { fill: chartColors.muted, fontSize: 12 },
};

export const chartGrid = {
  stroke: chartColors.grid,
  strokeDasharray: "4 6",
  vertical: false,
};

export function ChartGradientDefs() {
  return (
    <defs>
      <linearGradient id="primaryBar" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stopColor={chartColors.primary} stopOpacity={0.92} />
        <stop offset="100%" stopColor={chartColors.primary} stopOpacity={0.46} />
      </linearGradient>
      <linearGradient id="sleepBar" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stopColor={chartColors.blue} stopOpacity={0.56} />
        <stop offset="100%" stopColor={chartColors.blueSoft} stopOpacity={0.82} />
      </linearGradient>
      <linearGradient id="paceArea" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stopColor={chartColors.primary} stopOpacity={0.34} />
        <stop offset="88%" stopColor={chartColors.primarySoft} stopOpacity={0.08} />
      </linearGradient>
    </defs>
  );
}

type ChartTooltipEntry = {
  color?: string;
  dataKey?: string | number;
  name?: ReactNode;
  value?: ReactNode;
  payload?: unknown;
};

type ChartTooltipProps = React.ComponentProps<typeof Tooltip>;

type ChartTooltipContentProps = {
  active?: boolean;
  label?: ReactNode;
  payload?: ChartTooltipEntry[];
  formatter?: ChartTooltipProps["formatter"];
  labelFormatter?: ChartTooltipProps["labelFormatter"];
};

function ChartTooltipContent({ active, payload, label, formatter, labelFormatter }: ChartTooltipContentProps) {
  if (!active || !payload?.length) return null;

  const visible = payload.filter((entry) => entry.value != null);
  if (!visible.length) return null;

  const formattedLabel = labelFormatter ? labelFormatter(label, visible as never) : label;

  return (
    <div className="chart-tooltip">
      {formattedLabel != null && formattedLabel !== "" && <strong>{formattedLabel}</strong>}
      {visible.map((entry, idx) => {
        const rawOut = formatter
          ? formatter(entry.value as never, entry.name as never, entry as never, idx, visible as never)
          : undefined;
        const [displayValue, displayName] = Array.isArray(rawOut)
          ? [rawOut[0], rawOut[1] ?? entry.name]
          : rawOut !== undefined
          ? [rawOut, entry.name]
          : [formatTooltipValue(entry.value), entry.name];
        return (
          <span key={`${entry.name}-${entry.dataKey}-${idx}`}>
            <i style={{ background: entry.color ?? chartColors.muted }} />
            {displayName != null && displayName !== "" ? `${displayName}: ` : ""}
            {displayValue}
          </span>
        );
      })}
    </div>
  );
}

function formatTooltipValue(value: ReactNode) {
  if (typeof value === "number") return Number.isInteger(value) ? value : value.toFixed(1);
  return value;
}

export function ChartTooltip({ formatter, labelFormatter, ...props }: Omit<ChartTooltipProps, "content">) {
  return (
    <Tooltip
      cursor={{ stroke: chartColors.grid, strokeWidth: 1 }}
      content={<ChartTooltipContent formatter={formatter} labelFormatter={labelFormatter} />}
      {...props}
    />
  );
}
