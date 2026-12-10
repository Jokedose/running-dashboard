import { TrendingUp } from "lucide-react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PlanTrajectoryPoint } from "../utils/planVisuals";
import { ChartGradientDefs, chartAxis, chartColors, chartGrid, chartMargin } from "./ChartKit";
import { Panel } from "./Panel";

type TrajectoryTooltipProps = {
  active?: boolean;
  payload?: Array<{
    color?: string;
    dataKey?: string | number;
    name?: string;
    value?: number | string | null;
    payload?: PlanTrajectoryPoint;
  }>;
};

function TrajectoryTooltip({ active, payload }: TrajectoryTooltipProps) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  const entries = payload.filter((entry) => entry.value != null);

  return (
    <div className="chart-tooltip">
      {point && (
        <strong>
          {point.isoWeek}
          {point.isTodayWeek ? " · 📍 วันนี้" : ""}
        </strong>
      )}
      {entries.length > 0 ? (
        entries.map((entry) => (
          <span key={String(entry.dataKey)}>
            <i style={{ background: entry.color ?? chartColors.primary }} />
            {entry.name}: {Math.round(Number(entry.value))} นาที
          </span>
        ))
      ) : (
        <span>ยังไม่มีข้อมูลสัปดาห์นี้</span>
      )}
    </div>
  );
}

export function PlanTrajectoryChart({
  points,
  className = "",
}: {
  points: PlanTrajectoryPoint[];
  className?: string;
}) {
  const todayPoint = points.find((p) => p.isTodayWeek);

  return (
    <Panel
      title="เส้นทางวันวิ่งยาว · แผน vs จริง"
      subtitle="เทียบเวลานานสุดต่อสัปดาห์ (นาที) รอบสัปดาห์ปัจจุบัน"
      className={className}
      action={
        <span className="visual-pill">
          <TrendingUp size={13} />
          {todayPoint ? `สัปดาห์นี้ ${todayPoint.label}` : `${points.length} สัปดาห์`}
        </span>
      }
    >
      {points.length === 0 ? (
        <p className="chart-note">ยังไม่มีข้อมูลแผนซ้อมหรือบันทึกวิ่งสำหรับสร้างเส้นทาง</p>
      ) : (
        <>
          <div className="trajectory-legend" aria-hidden="true">
            <span>
              <i className="trajectory-swatch-bar" /> วิ่งยาวจริง (นาที)
            </span>
            <span>
              <i className="trajectory-swatch-line" /> แผนวันยาว (นาที)
            </span>
            {todayPoint && (
              <span>
                <i className="trajectory-swatch-today" /> 📍 วันนี้ ({todayPoint.label})
              </span>
            )}
          </div>

          <ResponsiveContainer width="100%" height={236}>
            <ComposedChart data={points} margin={{ ...chartMargin, top: 26, right: 16 }}>
              <ChartGradientDefs />
              <CartesianGrid {...chartGrid} />
              <XAxis dataKey="label" {...chartAxis} minTickGap={10} />
              <YAxis
                {...chartAxis}
                unit="m"
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ stroke: chartColors.grid, strokeWidth: 1 }}
                content={<TrajectoryTooltip />}
              />
              {todayPoint && (
                <ReferenceLine
                  x={todayPoint.label}
                  stroke={chartColors.accent}
                  strokeDasharray="4 4"
                  strokeWidth={2}
                  label={{
                    value: "📍 วันนี้",
                    position: "top",
                    fill: chartColors.accent,
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                />
              )}
              <Bar
                dataKey="actualLongMin"
                name="วิ่งยาวจริง"
                fill="url(#primaryBar)"
                radius={[6, 6, 0, 0]}
                maxBarSize={26}
              />
              <Line
                type="monotone"
                dataKey="plannedLongMin"
                name="แผนวันยาว"
                stroke={chartColors.amber}
                strokeWidth={2.5}
                strokeDasharray="6 4"
                dot={{ r: 3, fill: chartColors.amber, strokeWidth: 0 }}
                activeDot={{ r: 5, strokeWidth: 0 }}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </>
      )}
    </Panel>
  );
}
