import type { RunLap, RunLog } from "../types";
import { shortDate } from "./format";
import { classifySession } from "./session";

export type EfPoint = {
  runDate: string;
  date: string;
  ef: number;
  efRolling: number;
  paceSecPerKm: number;
  avgHrBpm: number;
  includesWalkWuCd: boolean;
};

export type EfTrendSummary = {
  points: EfPoint[];
  latestEf: number | null;
  rollingEf: number | null;
  bestEf: number | null;
  trendDeltaPct: number | null;
  trendDirection: "up" | "down" | "flat" | "insufficient";
  /** Reference EF for 10:00/km @ 147 bpm Z2 (~1.13) */
  milestone10MinEf: number;
};

/** EF = (speed in m/s) / avgHR * 100 = (1000 / pace_sec_per_km) / avg_hr_bpm * 100 */
export function computeEf(paceSecPerKm: number | null | undefined, avgHrBpm: number | null | undefined): number | null {
  if (paceSecPerKm == null || avgHrBpm == null || paceSecPerKm <= 0 || avgHrBpm <= 0) return null;
  return Math.round(((1000 / paceSecPerKm) / avgHrBpm) * 10000) / 100;
}

/**
 * แยกช่วง Main ออกจาก walk WU/CD เมื่อไฟล์มี structural laps ที่เดินช่วงหัว/ท้าย
 * เพื่อไม่ให้ช่วงเดิน 10 นาทีดึง EF ของวันวิ่งสั้นลงเกินจริงเทียบกับวันวิ่งยาว
 */
function extractMainMetrics(run: RunLog): { paceSecPerKm: number | null; avgHrBpm: number | null; includesWalkWuCd: boolean } {
  const laps = run.laps;
  if (laps && laps.length >= 3) {
    const isWalkLap = (lap: RunLap) => lap.elapsed_s <= 660 && lap.cadence_spm != null && lap.cadence_spm < 140;
    const hasHead = isWalkLap(laps[0]);
    const hasTail = isWalkLap(laps[laps.length - 1]);
    if (hasHead || hasTail) {
      const start = hasHead ? 1 : 0;
      const end = hasTail ? laps.length - 1 : laps.length;
      const mainLaps = laps.slice(start, end);
      const totalSec = mainLaps.reduce((s, l) => s + l.elapsed_s, 0);
      const totalDist = mainLaps.reduce((s, l) => s + (l.distance_km ?? 0), 0);
      const hrWeighted = mainLaps.reduce((s, l) => s + (l.avg_hr != null ? l.avg_hr * l.elapsed_s : 0), 0);
      const hrSec = mainLaps.reduce((s, l) => s + (l.avg_hr != null ? l.elapsed_s : 0), 0);
      if (totalSec > 0 && totalDist > 0 && hrSec > 0) {
        return {
          paceSecPerKm: Math.round(totalSec / totalDist),
          avgHrBpm: Math.round((hrWeighted / hrSec) * 10) / 10,
          includesWalkWuCd: false,
        };
      }
    }
  }
  return {
    paceSecPerKm: run.pace_sec_per_km,
    avgHrBpm: run.avg_hr_bpm,
    includesWalkWuCd: true,
  };
}

/**
 * สร้างชุดข้อมูล Aerobic Efficiency (EF) สำหรับวัน Easy + Long run
 * พร้อมค่าเฉลี่ยเคลื่อนที่ 4 ครั้งล่าสุด (rolling 4) เพื่อตัด noise จากอากาศร้อน/ความล้ารายวัน
 */
export function buildEfTrend(runs: RunLog[], limit = 24, windowSize = 4): EfTrendSummary {
  const milestone10MinEf = computeEf(600, 147) ?? 1.13;

  const aerobic = [...runs]
    .filter((r) => {
      const kind = classifySession(r.session_type);
      return (kind === "easy" || kind === "long") && r.avg_hr_bpm != null && r.pace_sec_per_km != null && r.avg_hr_bpm > 0 && r.pace_sec_per_km > 0;
    })
    .sort((a, b) => a.run_date.localeCompare(b.run_date));

  const rawPoints = aerobic
    .map((r) => {
      const metrics = extractMainMetrics(r);
      const ef = computeEf(metrics.paceSecPerKm, metrics.avgHrBpm);
      if (ef == null || metrics.paceSecPerKm == null || metrics.avgHrBpm == null) return null;
      return {
        runDate: r.run_date,
        date: shortDate(r.run_date),
        ef,
        paceSecPerKm: metrics.paceSecPerKm,
        avgHrBpm: metrics.avgHrBpm,
        includesWalkWuCd: metrics.includesWalkWuCd,
      };
    })
    .filter((p): p is NonNullable<typeof p> => p != null);

  const withRolling: EfPoint[] = rawPoints.map((pt, idx) => {
    const start = Math.max(0, idx - windowSize + 1);
    const slice = rawPoints.slice(start, idx + 1);
    const avg = slice.reduce((sum, item) => sum + item.ef, 0) / slice.length;
    return {
      ...pt,
      efRolling: Math.round(avg * 100) / 100,
    };
  });

  const points = withRolling.slice(-limit);
  if (points.length === 0) {
    return {
      points: [],
      latestEf: null,
      rollingEf: null,
      bestEf: null,
      trendDeltaPct: null,
      trendDirection: "insufficient",
      milestone10MinEf,
    };
  }

  const latestPoint = points[points.length - 1];
  const bestEf = Math.max(...points.map((p) => p.ef));

  let trendDeltaPct: number | null = null;
  let trendDirection: EfTrendSummary["trendDirection"] = "insufficient";
  if (withRolling.length >= windowSize * 2) {
    const recent = withRolling.slice(-windowSize);
    const prev = withRolling.slice(-windowSize * 2, -windowSize);
    const recentAvg = recent.reduce((s, p) => s + p.ef, 0) / recent.length;
    const prevAvg = prev.reduce((s, p) => s + p.ef, 0) / prev.length;
    if (prevAvg > 0) {
      trendDeltaPct = Math.round(((recentAvg - prevAvg) / prevAvg) * 1000) / 10;
      trendDirection = trendDeltaPct >= 1.5 ? "up" : trendDeltaPct <= -1.5 ? "down" : "flat";
    }
  }

  return {
    points,
    latestEf: latestPoint.ef,
    rollingEf: latestPoint.efRolling,
    bestEf,
    trendDeltaPct,
    trendDirection,
    milestone10MinEf,
  };
}
