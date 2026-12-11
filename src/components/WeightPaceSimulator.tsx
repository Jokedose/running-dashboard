import { useState } from "react";
import { CheckCircle2, Gauge, Scale, ShieldAlert, Timer } from "lucide-react";
import { simulateHalfMarathon } from "../utils/bodyTargets";
import { pace, raceTime } from "../utils/format";
import { Panel } from "./Panel";

const MIN_TARGET_WEIGHT = 63;
const MAX_TARGET_WEIGHT = 75;
const MIN_BASE_PACE_SEC = 510; // 8:30/km
const MAX_BASE_PACE_SEC = 690; // 11:30/km
const DEFAULT_BASE_PACE_SEC = 600; // 10:00/km

function initialTargetWeight(currentWeightKg: number | null | undefined): number {
  if (currentWeightKg != null && Number.isFinite(currentWeightKg) && currentWeightKg < 68) {
    return Math.round(currentWeightKg * 2) / 2;
  }
  return 68;
}

export function WeightPaceSimulator({
  currentWeightKg,
  className = "span-12",
}: {
  currentWeightKg?: number | null;
  className?: string;
}) {
  const baselineWeight =
    currentWeightKg != null && Number.isFinite(currentWeightKg) ? currentWeightKg : 74.6;
  const hasRealWeight = currentWeightKg != null && Number.isFinite(currentWeightKg);

  const sliderMin = Math.min(MIN_TARGET_WEIGHT, Math.floor(baselineWeight));
  const sliderMax = Math.max(MAX_TARGET_WEIGHT, Math.ceil(baselineWeight));
  const defaultTarget = Math.min(sliderMax, Math.max(sliderMin, initialTargetWeight(currentWeightKg)));

  const [userTargetWeight, setUserTargetWeight] = useState<number | null>(null);
  const targetWeightKg = userTargetWeight == null ? defaultTarget : Math.min(sliderMax, Math.max(sliderMin, userTargetWeight));
  const [basePaceSec, setBasePaceSec] = useState<number>(DEFAULT_BASE_PACE_SEC);

  const sim = simulateHalfMarathon({
    currentWeightKg: baselineWeight,
    targetWeightKg,
    basePaceSecPerKm: basePaceSec,
  });

  const weightDiff = Number((baselineWeight - targetWeightKg).toFixed(1));
  const savedLabel =
    sim.timeSavedMin > 0
      ? `เร็วขึ้น ${sim.timeSavedMin.toFixed(1)} นาที`
      : sim.timeSavedMin < 0
        ? `ช้าลง ${Math.abs(sim.timeSavedMin).toFixed(1)} นาที`
        : "เท่าเดิม";

  return (
    <Panel
      title="Weight × Pace 21.1K Simulator"
      subtitle="จำลองผลของการลดน้ำหนักต่อเพซ แรงกระแทกข้อต่อ และเวลาจบ Half Marathon 21.1 km"
      className={className}
      action={
        <span className="visual-pill">
          <Scale size={13} />
          {hasRealWeight ? `น้ำหนักปัจจุบัน ${baselineWeight.toFixed(1)} kg` : `ฐานอ้างอิง ${baselineWeight.toFixed(1)} kg`}
        </span>
      }
    >
      <div className="sim-layout">
        <div className="sim-controls">
          <div className="sim-control">
            <div className="sim-control-head">
              <label htmlFor="sim-target-weight">น้ำหนักเป้าหมายวันแข่ง</label>
              <strong className="sim-control-val">
                {targetWeightKg.toFixed(1)} kg{" "}
                <span>({weightDiff > 0 ? `−${weightDiff.toFixed(1)} kg` : weightDiff < 0 ? `+${Math.abs(weightDiff).toFixed(1)} kg` : "คงเดิม"})</span>
              </strong>
            </div>
            <input
              id="sim-target-weight"
              className="sim-range"
              type="range"
              min={sliderMin}
              max={sliderMax}
              step={0.5}
              value={targetWeightKg}
              onChange={(e) => setUserTargetWeight(Number(e.target.value))}
            />
            <div className="sim-scale-labels">
              <span>{sliderMin} kg</span>
              <span>68 kg</span>
              <span>{sliderMax} kg</span>
            </div>
          </div>

          <div className="sim-control">
            <div className="sim-control-head">
              <label htmlFor="sim-base-pace">เพซฐานปัจจุบัน (Base pace)</label>
              <strong className="sim-control-val">{pace(basePaceSec)}</strong>
            </div>
            <input
              id="sim-base-pace"
              className="sim-range"
              type="range"
              min={MIN_BASE_PACE_SEC}
              max={MAX_BASE_PACE_SEC}
              step={5}
              value={basePaceSec}
              onChange={(e) => setBasePaceSec(Number(e.target.value))}
            />
            <div className="sim-scale-labels">
              <span>8:30/km</span>
              <span>10:00/km</span>
              <span>11:30/km</span>
            </div>
          </div>
        </div>

        <div className="sim-results-grid">
          <div className="sim-result-card primary">
            <span className="sim-result-label">
              <Timer size={14} /> คาดการณ์จบ 21.1K
            </span>
            <strong className="sim-result-value">{raceTime(sim.projected21kMin)}</strong>
            <small className="sim-result-note">
              เพซคาดการณ์ {pace(sim.projectedPaceSecPerKm)} (จากเดิม {raceTime(sim.base21kMin)})
            </small>
          </div>

          <div className="sim-result-card">
            <span className="sim-result-label">
              <Gauge size={14} /> เวลาที่ประหยัดได้
            </span>
            <strong className="sim-result-value">{savedLabel}</strong>
            <small className="sim-result-note">
              ประมาณ ~2.5 วินาที/km ต่อไขมันที่ลด 1 kg
            </small>
          </div>

          <div className="sim-result-card">
            <span className="sim-result-label">
              <Scale size={14} /> แรงกระแทกต่อก้าวลดลง
            </span>
            <strong className="sim-result-value">
              {sim.impactReductionPct > 0 ? `−${sim.impactReductionPct.toFixed(1)}%` : `${sim.impactReductionPct.toFixed(1)}%`}
            </strong>
            <small className="sim-result-note">ช่วยถนอมหน้าแข้งขวาตลอดระยะ 21.1 km</small>
          </div>
        </div>

        <div className="sim-cutoffs">
          <span className={`metric-trend ${sim.beatsCutoff240 ? "good" : "warn"}`}>
            {sim.beatsCutoff240 ? <CheckCircle2 size={13} /> : <ShieldAlert size={13} />}
            {sim.beatsCutoff240 ? "ผ่าน Cutoff 4:00 (240 นาที)" : "เกิน Cutoff 4:00 (240 นาที)"}
          </span>
          <span className={`metric-trend ${sim.beatsCutoff210 ? "good" : "neutral"}`}>
            {sim.beatsCutoff210 ? <CheckCircle2 size={13} /> : <Timer size={13} />}
            {sim.beatsCutoff210 ? "ถึงหมุด 3:30 (210 นาที)" : "ยังไม่ถึงหมุด 3:30 (210 นาที)"}
          </span>
        </div>
      </div>
    </Panel>
  );
}
