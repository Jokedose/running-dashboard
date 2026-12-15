import { useState } from "react";
import { CheckCircle2, Droplets, Footprints, ShieldAlert, Timer } from "lucide-react";
import { pace, raceTime } from "../utils/format";
import {
  HALF_STRATEGIES,
  cutoffBufferMin,
  fuelTimeline,
  projectAll,
  type HalfStrategyKind,
} from "../utils/halfStrategy";
import { Panel } from "./Panel";

const CUTOFFS = [210, 225, 240];
const HEAT_OPTIONS = [
  { pct: 0, label: "เย็น (≤ 25°C)" },
  { pct: 3, label: "อุ่น (~28°C)" },
  { pct: 6, label: "ร้อนชื้น (≥ 30°C)" },
];
const MIN_PACE = 570; // 9:30/km

function chipStyle(active: boolean) {
  return {
    minHeight: 44,
    padding: "8px 14px",
    borderRadius: 10,
    cursor: "pointer",
    font: "inherit",
    color: "var(--color-ink)",
    border: active ? "2px solid var(--color-primary)" : "1px solid var(--color-line)",
    background: active ? "rgba(79,138,120,0.10)" : "#fff",
  } as const;
}
const MAX_PACE = 750; // 12:30/km

export function HalfMarathonEngine({
  defaultRunPaceSec = 675,
  cutoffMinutes,
  className = "span-12",
}: {
  /** Running-only easy pace to start from; profile easy Z2 is ~11:15-11:35/km. */
  defaultRunPaceSec?: number;
  cutoffMinutes?: number | null;
  className?: string;
}) {
  const [runPaceSec, setRunPaceSec] = useState(defaultRunPaceSec);
  const [walkPaceSec, setWalkPaceSec] = useState(900);
  const [heatPct, setHeatPct] = useState(3);
  const [hrWalkEveryKm, setHrWalkEveryKm] = useState(2);
  const initialCutoff = cutoffMinutes && CUTOFFS.includes(cutoffMinutes) ? cutoffMinutes : 240;
  const [cutoff, setCutoff] = useState(initialCutoff);
  const [selected, setSelected] = useState<HalfStrategyKind>("rw41");

  const projections = projectAll({ runPaceSec, walkPaceSec, heatPct, hrWalkEveryKm, hrWalkSec: 45 });
  const chosen = projections.find((p) => p.kind === selected) ?? projections[0];
  const stops = fuelTimeline(chosen.finishSec, chosen.avgPaceSec, 35);

  return (
    <Panel
      title="21.1K Run/Walk Engine"
      subtitle="เทียบ 4 กลยุทธ์จากเพซที่ใส่เอง · Cut-off · จุดน้ำ/เกลือแร่/เจล"
      className={className}
      action={
        <span className="visual-pill">
          <Footprints size={13} /> เพซช่วงวิ่ง {pace(runPaceSec)}
        </span>
      }
    >
      <div className="sim-layout">
        <div className="sim-controls">
          <div className="sim-control">
            <div className="sim-control-head">
              <label htmlFor="half-run-pace">เพซช่วงวิ่ง (ไม่รวมช่วงเดิน)</label>
              <strong className="sim-control-val">{pace(runPaceSec)}</strong>
            </div>
            <input
              id="half-run-pace"
              className="sim-range"
              type="range"
              min={MIN_PACE}
              max={MAX_PACE}
              step={5}
              value={runPaceSec}
              onChange={(e) => setRunPaceSec(Number(e.target.value))}
            />
            <div className="sim-scale-labels">
              <span>9:30/km</span>
              <span>11:00/km</span>
              <span>12:30/km</span>
            </div>
          </div>

          <div className="sim-control">
            <div className="sim-control-head">
              <label htmlFor="half-walk-pace">เพซช่วงเดิน</label>
              <strong className="sim-control-val">{pace(walkPaceSec)}</strong>
            </div>
            <input
              id="half-walk-pace"
              className="sim-range"
              type="range"
              min={780}
              max={1080}
              step={15}
              value={walkPaceSec}
              onChange={(e) => setWalkPaceSec(Number(e.target.value))}
            />
            <div className="sim-scale-labels">
              <span>13:00/km</span>
              <span>15:00/km</span>
              <span>18:00/km</span>
            </div>
          </div>

          <div className="sim-control">
            <div className="sim-control-head">
              <label htmlFor="half-hr-every">HR-Triggered: เดิน 45 วิ ทุก</label>
              <strong className="sim-control-val">{hrWalkEveryKm.toFixed(1)} km</strong>
            </div>
            <input
              id="half-hr-every"
              className="sim-range"
              type="range"
              min={1}
              max={4}
              step={0.5}
              value={hrWalkEveryKm}
              onChange={(e) => setHrWalkEveryKm(Number(e.target.value))}
            />
          </div>

          <div className="sim-control">
            <span className="sim-control-head">อากาศวันแข่ง (เพิ่มเพซช่วงวิ่ง)</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {HEAT_OPTIONS.map((h) => (
                <button
                  key={h.pct}
                  type="button"
                  aria-pressed={heatPct === h.pct}
                  onClick={() => setHeatPct(h.pct)}
                  style={chipStyle(heatPct === h.pct)}
                >
                  {h.label}
                  {h.pct ? ` +${h.pct}%` : ""}
                </button>
              ))}
            </div>
          </div>

          <div className="sim-control">
            <span className="sim-control-head">Cut-off</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {CUTOFFS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={cutoff === c}
                  onClick={() => setCutoff(c)}
                  style={chipStyle(cutoff === c)}
                >
                  {raceTime(c)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", fontSize: "0.85rem", fontVariantNumeric: "tabular-nums" }}>
            <thead>
              <tr style={{ borderBottom: "2px solid var(--color-line)" }}>
                <th style={{ textAlign: "left", padding: "8px 6px" }}>กลยุทธ์</th>
                <th style={{ textAlign: "right", padding: "8px 6px" }}>เพซเฉลี่ย</th>
                <th style={{ textAlign: "right", padding: "8px 6px" }}>เวลาจบ</th>
                <th style={{ textAlign: "right", padding: "8px 6px" }}>เทียบ cut-off</th>
              </tr>
            </thead>
            <tbody>
              {projections.map((p) => {
                const meta = HALF_STRATEGIES.find((s) => s.kind === p.kind)!;
                const buffer = cutoffBufferMin(p.finishSec, cutoff);
                const isSel = p.kind === selected;
                return (
                  <tr
                    key={p.kind}
                    onClick={() => setSelected(p.kind)}
                    style={{
                      borderBottom: "1px solid var(--color-line-soft)",
                      cursor: "pointer",
                      background: isSel ? "var(--color-primary-soft)" : undefined,
                    }}
                  >
                    <td style={{ padding: "8px 6px" }}>
                      <button
                        type="button"
                        onClick={() => setSelected(p.kind)}
                        aria-pressed={isSel}
                        style={{ all: "unset", cursor: "pointer", fontWeight: isSel ? 750 : 600 }}
                      >
                        {meta.label}
                      </button>
                      <div style={{ fontSize: "0.72rem", color: "var(--color-muted)" }}>{meta.desc}</div>
                    </td>
                    <td style={{ padding: "8px 6px", textAlign: "right" }}>{pace(p.avgPaceSec)}</td>
                    <td style={{ padding: "8px 6px", textAlign: "right" }}>{raceTime(p.finishSec / 60)}</td>
                    <td style={{ padding: "8px 6px", textAlign: "right" }}>
                      <span className={`metric-trend ${buffer >= 10 ? "good" : buffer >= 0 ? "neutral" : "warn"}`}>
                        {buffer >= 0 ? <CheckCircle2 size={13} /> : <ShieldAlert size={13} />}
                        {buffer >= 0 ? `เหลือ ${buffer.toFixed(1)} นาที` : `เกิน ${Math.abs(buffer).toFixed(1)} นาที`}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div>
          <div className="sim-control-head" style={{ marginBottom: 8 }}>
            <span>
              <Droplets size={14} /> จุดน้ำ/เกลือแร่/เจล ทุก 35 นาที — {HALF_STRATEGIES.find((s) => s.kind === selected)!.label}
            </span>
          </div>
          {stops.length ? (
            <ul className="clean-list">
              {stops.map((s) => (
                <li key={s.atMin}>
                  <Timer size={12} /> นาทีที่ {s.atMin} (~km {s.atKm.toFixed(1)}) · {s.item}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: 0 }}>-</p>
          )}
        </div>

        <div className="sim-cutoffs">
          <span className="metric-trend neutral">
            Z2 Pace Countdown: ยังไม่มีข้อมูลพอ — รอค่าเฉพาะช่วงวิ่งจาก run log ~8 สัปดาห์ (F4-lite)
          </span>
        </div>
      </div>
    </Panel>
  );
}
