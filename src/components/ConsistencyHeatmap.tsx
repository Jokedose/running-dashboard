import type { CSSProperties } from "react";
import { CalendarDays } from "lucide-react";
import { WEEKDAYS_SHORT } from "../utils/calendarDates";
import { todayIso } from "../utils/data";
import type { HeatmapCell, HeatmapStatus } from "../utils/planVisuals";
import { Panel } from "./Panel";

const MONTHS_SHORT_TH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

const LEGEND_ITEMS: Array<{ status: HeatmapStatus; label: string }> = [
  { status: "good", label: "คุมดี" },
  { status: "warn", label: "หลุดโซน" },
  { status: "pain", label: "มีอาการ" },
  { status: "empty", label: "พัก" },
];

function weekMonthLabel(matrix: HeatmapCell[][], idx: number): string {
  const mondayDate = matrix[idx]?.[0]?.date ?? "";
  if (!mondayDate) return "";
  const month = mondayDate.slice(5, 7);
  if (idx === 0) {
    const nextMonth = matrix[1]?.[0]?.date?.slice(5, 7);
    if (nextMonth && nextMonth !== month) return "";
  } else {
    const prevMonth = matrix[idx - 1]?.[0]?.date?.slice(5, 7);
    if (prevMonth === month) return "";
  }
  const monthIdx = Number(month) - 1;
  return monthIdx >= 0 && monthIdx < 12 ? MONTHS_SHORT_TH[monthIdx] : "";
}

export function ConsistencyHeatmap({
  matrix,
  today = todayIso(),
  className = "",
}: {
  matrix: HeatmapCell[][];
  today?: string;
  className?: string;
}) {
  const flatPast = matrix.flat().filter((cell) => cell.status !== "future");
  const activeDays = flatPast.filter((cell) => cell.runsCount > 0).length;
  const goodDays = flatPast.filter((cell) => cell.status === "good").length;
  const weekCount = Math.max(1, matrix.length);
  const gridStyle = { "--heatmap-weeks": weekCount } as CSSProperties;

  return (
    <Panel
      title={`ความสม่ำเสมอ ${weekCount} สัปดาห์`}
      subtitle="วินัยซ้อมรายวัน (จ–อา) · โซนหัวใจและอาการ"
      className={className}
      action={
        <span className="visual-pill">
          <CalendarDays size={13} />
          วิ่ง {activeDays} วัน
        </span>
      }
    >
      <div className="heatmap-wrap" style={gridStyle}>
        <div className="heatmap-months" aria-hidden="true">
          <span />
          {matrix.map((col, idx) => (
            <span key={col[0]?.date ?? idx}>{weekMonthLabel(matrix, idx)}</span>
          ))}
        </div>

        <div className="heatmap-grid" aria-label={`ตารางความสม่ำเสมอการวิ่ง ${weekCount} สัปดาห์`}>
          <div className="heatmap-weekdays" aria-hidden="true">
            {WEEKDAYS_SHORT.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          {matrix.map((col, wIdx) => (
            <div className="heatmap-week-col" key={col[0]?.date ?? wIdx}>
              {col.map((cell) => (
                <div
                  key={cell.date}
                  className={`heatmap-cell ${cell.status}${cell.date === today ? " is-today" : ""}`}
                  title={cell.tooltip}
                  aria-label={cell.tooltip}
                />
              ))}
            </div>
          ))}
        </div>

        <div className="heatmap-footer">
          <div className="heatmap-legend">
            {LEGEND_ITEMS.map((item) => (
              <span key={item.status}>
                <i className={`heatmap-cell ${item.status}`} aria-hidden="true" />
                {item.label}
              </span>
            ))}
          </div>
          <span className="heatmap-summary-note">
            คุมโซนดี {goodDays}/{activeDays} วัน
          </span>
        </div>
      </div>
    </Panel>
  );
}
