import { Flame, Scale, UtensilsCrossed } from "lucide-react";
import type { DashboardData } from "../types";
import { computeDynamicBodyTargets } from "../utils/bodyTargets";
import { todayIso } from "../utils/data";
import { Panel } from "./Panel";

function fmtKcal(value: number | null | undefined): string {
  return value == null ? "-" : `${Math.round(value).toLocaleString("en-US")} kcal`;
}

export function DynamicBodyTargetsCard({
  data,
  today = todayIso(),
  className = "span-12",
}: {
  data: DashboardData;
  today?: string;
  className?: string;
}) {
  const targets = computeDynamicBodyTargets(data.body, data.profile, today);

  const freshnessLabel =
    targets.daysSinceWeighIn == null
      ? "ยังไม่มีบันทึกชั่ง · ใช้ค่าสำรอง"
      : targets.weighInStale
        ? `ชั่งล่าสุด ${targets.daysSinceWeighIn} วันที่แล้ว · แนะนำชั่งอัปเดต`
        : targets.daysSinceWeighIn === 0
          ? `ชั่งวันนี้ (${targets.measuredDate})`
          : `ชั่ง ${targets.daysSinceWeighIn} วันที่แล้ว (${targets.measuredDate})`;

  const weightSub =
    targets.measuredDate != null
      ? `อัปเดต ${targets.measuredDate}`
      : targets.usedProfileWeightFallback
        ? "ดึงจากโปรไฟล์"
        : "รอชั่งครั้งแรก";

  const bmrSub = targets.usedDefaultBmrFallback ? "ค่าตั้งต้น 1,577 kcal" : "จากผลชั่งล่าสุด";

  return (
    <Panel
      title="เป้าหมายพลังงาน & โปรตีนรายวัน"
      subtitle="คำนวณอัตโนมัติจากน้ำหนักและ BMR ล่าสุด · วันพัก −375 kcal, โปรตีน 1.8 g/kg"
      className={className}
      action={
        <span className={`metric-trend ${targets.weighInStale ? "warn" : "good"}`}>
          {freshnessLabel}
        </span>
      }
    >
      <div className="body-targets-layout">
        <div className="body-targets-grid">
          <div className="body-target-tile">
            <span className="body-target-label">
              <Scale size={14} /> น้ำหนักล่าสุด
            </span>
            <strong className="body-target-value">
              {targets.weightKg != null ? `${targets.weightKg.toFixed(1)} kg` : "-"}
            </strong>
            <small className="body-target-note">{weightSub}</small>
          </div>

          <div className="body-target-tile">
            <span className="body-target-label">
              <Flame size={14} /> BMR · TDEE วันพัก
            </span>
            <strong className="body-target-value">{fmtKcal(targets.restTdee)}</strong>
            <small className="body-target-note">
              BMR {Math.round(targets.bmrKcal).toLocaleString("en-US")} × 1.35 ({bmrSub})
            </small>
          </div>

          <div className="body-target-tile highlight-good">
            <span className="body-target-label">
              <UtensilsCrossed size={14} /> เป้ากินวันพัก
            </span>
            <strong className="body-target-value">{fmtKcal(targets.targetIntakeRest)}</strong>
            <small className="body-target-note">Rest TDEE − 375 kcal deficit</small>
          </div>

          <div className="body-target-tile highlight-accent">
            <span className="body-target-label">โปรตีนเป้าหมาย/วัน</span>
            <strong className="body-target-value">
              {targets.proteinTargetG != null ? `${targets.proteinTargetG} g` : "-"}
            </strong>
            <small className="body-target-note">1.8 g/kg · รักษามวลกล้ามเนื้อ</small>
          </div>
        </div>

        <div className="body-tdee-strip" aria-label="TDEE ตามประเภทวันซ้อม">
          <div className="body-tdee-chip">
            <span>วันพัก (Rest)</span>
            <strong>{fmtKcal(targets.restTdee)}</strong>
          </div>
          <div className="body-tdee-chip">
            <span>วันวิ่งเบา (+350)</span>
            <strong>{fmtKcal(targets.easyRunTdee)}</strong>
          </div>
          <div className="body-tdee-chip">
            <span>วันวิ่งยาว (+650)</span>
            <strong>{fmtKcal(targets.longRunTdee)}</strong>
          </div>
        </div>
      </div>
    </Panel>
  );
}
