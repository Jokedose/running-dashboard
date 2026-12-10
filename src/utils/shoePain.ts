import type { RunLog } from "../types";
import { painLevel } from "./session";

export type ShoePainStat = {
  shoeSlug: string;
  totalRuns: number;
  painRuns: number;
  painRatePct: number;
  avgDurationMin: number | null;
  avgCadenceSpm: number | null;
  avgGctMs: number | null;
};

function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/**
 * สรุปความสัมพันธ์ระหว่างรองเท้ากับอาการเจ็บ + biomechanics (duration, cadence, GCT)
 * ใช้ประกอบการตัดสินใจ shoe rotation — อ่านคู่กับระยะเวลาเฉลี่ยเสมอ เพราะรองเท้าที่ใช้เฉพาะวันสั้น
 * อาจดูมีอาการน้อยกว่าคู่ที่ใช้ในวันยาวโดยธรรมชาติ
 */
export function shoePainStats(runs: RunLog[]): ShoePainStat[] {
  const groups = new Map<string, RunLog[]>();
  for (const r of runs) {
    const slug = r.shoe_slug?.trim();
    if (!slug) continue;
    const list = groups.get(slug) ?? [];
    list.push(r);
    groups.set(slug, list);
  }

  return [...groups.entries()]
    .map(([shoeSlug, list]) => {
      const painRuns = list.filter((r) => painLevel(r.pain) !== "none").length;
      const durations = list.map((r) => r.duration_min).filter((v): v is number => v != null && Number.isFinite(v));
      const cadences = list.map((r) => r.cadence_spm).filter((v): v is number => v != null && Number.isFinite(v));
      const gcts = list.map((r) => r.gct_ms).filter((v): v is number => v != null && Number.isFinite(v));
      const avgDur = mean(durations);
      const avgCad = mean(cadences);
      const avgGct = mean(gcts);
      return {
        shoeSlug,
        totalRuns: list.length,
        painRuns,
        painRatePct: Math.round((painRuns / list.length) * 100),
        avgDurationMin: avgDur != null ? Number(avgDur.toFixed(0)) : null,
        avgCadenceSpm: avgCad != null ? Number(avgCad.toFixed(1)) : null,
        avgGctMs: avgGct != null ? Number(avgGct.toFixed(0)) : null,
      };
    })
    .sort((a, b) => b.totalRuns - a.totalRuns || a.shoeSlug.localeCompare(b.shoeSlug));
}
