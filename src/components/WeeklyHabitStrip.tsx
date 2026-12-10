import { Activity, Check, Dumbbell, Scale } from "lucide-react";
import type { DashboardData } from "../types";
import { todayIso } from "../utils/data";
import { buildWeeklyHabits } from "../utils/planVisuals";

export function WeeklyHabitStrip({
  data,
  today = todayIso(),
}: {
  data: DashboardData;
  today?: string;
}) {
  const habits = buildWeeklyHabits(data, today);

  const runsHit = habits.runsDone >= habits.runsTarget;
  const strengthHit = habits.strengthDone >= habits.strengthTarget;
  const weighInValue =
    habits.daysSinceWeighIn == null
      ? "ยังไม่มี"
      : habits.daysSinceWeighIn === 0
        ? "วันนี้"
        : `${habits.daysSinceWeighIn} วัน`;

  const weighInNote = habits.weighInOk
    ? `${habits.latestWeightKg != null ? `${habits.latestWeightKg.toFixed(1)} kg · ` : ""}สดใหม่ (≤7 วัน)`
    : habits.daysSinceWeighIn == null
      ? "อัปเดตน้ำหนักเพื่อคำนวณเป้า"
      : "เกิน 7 วัน · แนะนำชั่งใหม่";

  return (
    <section className="weekly-habit-strip" aria-label={`Weekly habits ${habits.weekLabel}`}>
      <div className="weekly-habit-head">
        <span className="weekly-habit-kicker">นิสัยสัปดาห์นี้ · {habits.weekLabel}</span>
        <span className="weekly-habit-sub">จันทร์–อาทิตย์</span>
      </div>

      <div className="habit-strip-grid">
        <div className={`habit-chip-card ${runsHit ? "good" : habits.runsDone > 0 ? "neutral" : "warn"}`}>
          <div className="habit-chip-top">
            <span className="habit-chip-label">
              <Activity size={14} /> วิ่งสัปดาห์นี้
            </span>
            <span className="habit-dots" aria-hidden="true">
              {Array.from({ length: habits.runsTarget }, (_, i) => (
                <i key={i} className={i < habits.runsDone ? "filled" : ""} />
              ))}
            </span>
          </div>
          <div className="habit-chip-bottom">
            <strong className="habit-chip-value">
              {habits.runsDone}/{habits.runsTarget}
            </strong>
            <small className="habit-chip-detail">
              {runsHit ? (
                <>
                  <Check size={12} /> ครบเป้าแล้ว
                </>
              ) : (
                `อีก ${habits.runsTarget - habits.runsDone} ครั้ง`
              )}
            </small>
          </div>
        </div>

        <div className={`habit-chip-card ${strengthHit ? "good" : habits.strengthDone > 0 ? "neutral" : "warn"}`}>
          <div className="habit-chip-top">
            <span className="habit-chip-label">
              <Dumbbell size={14} /> เวทสัปดาห์นี้
            </span>
            <span className="habit-dots" aria-hidden="true">
              {Array.from({ length: habits.strengthTarget }, (_, i) => (
                <i key={i} className={i < habits.strengthDone ? "filled" : ""} />
              ))}
            </span>
          </div>
          <div className="habit-chip-bottom">
            <strong className="habit-chip-value">
              {habits.strengthDone}/{habits.strengthTarget}
            </strong>
            <small className="habit-chip-detail">
              {strengthHit ? (
                <>
                  <Check size={12} /> ครบเป้าแล้ว
                </>
              ) : (
                `อีก ${habits.strengthTarget - habits.strengthDone} ครั้ง`
              )}
            </small>
          </div>
        </div>

        <div className={`habit-chip-card ${habits.weighInOk ? "good" : "warn"}`}>
          <div className="habit-chip-top">
            <span className="habit-chip-label">
              <Scale size={14} /> ชั่งน้ำหนัก
            </span>
            <span className={`metric-trend ${habits.weighInOk ? "good" : "warn"}`}>
              {habits.weighInOk ? "อัปเดตแล้ว" : "ควรชั่งใหม่"}
            </span>
          </div>
          <div className="habit-chip-bottom">
            <strong className="habit-chip-value">{weighInValue}</strong>
            <small className="habit-chip-detail">{weighInNote}</small>
          </div>
        </div>
      </div>
    </section>
  );
}
