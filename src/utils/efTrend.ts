import type { RunLog } from "../types";
import { shortDate } from "./format";
import { classifySession } from "./session";

export type EfPoint = {
  runDate: string;
  date: string;
  ef: number;
  efRolling: number;
  paceSecPerKm: number;
  avgHrBpm: number;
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
      const ef = computeEf(r.pace_sec_per_km, r.avg_hr_bpm);
      if (ef == null) return null;
      return {
        runDate: r.run_date,
        date: shortDate(r.run_date),
        ef,
        paceSecPerKm: r.pace_sec_per_km!,
        avgHrBpm: r.avg_hr_bpm!,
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
