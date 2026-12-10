import { describe, expect, test } from "bun:test";
import type { RunLog } from "../src/types";
import { shoePainStats } from "../src/utils/shoePain";

const run = (overrides: Partial<RunLog>): RunLog =>
  ({
    id: "r1",
    run_date: "2026-11-30",
    session_type: "Easy run",
    laps: null,
    distance_km: 3.7,
    duration_min: 40,
    pace_sec_per_km: 647,
    avg_hr_bpm: 150,
    hr_max_bpm: 165,
    z1_percent: null,
    z2_percent: null,
    z3_percent: null,
    z4_percent: null,
    z5_percent: null,
    sweet_spot_percent: null,
    drift_bpm: null,
    decoupling_percent: null,
    decoupling_pahr_percent: null,
    trimp: null,
    kcal_net: null,
    kcal_source: null,
    pipeline_version: null,
    cadence_spm: 169,
    power_w: null,
    gct_ms: 300,
    stride_cm: null,
    temperature_c: null,
    humidity_percent: null,
    weather: null,
    shoe_slug: "new-balance-rebel-v5",
    rpe: null,
    pain: "ไม่มีอาการบาดเจ็บ",
    note: null,
    ...overrides,
  }) as RunLog;

describe("shoePainStats", () => {
  test("สรุปจำนวนรัน, อัตราอาการเจ็บ, เวลาเฉลี่ย และ cadence แยกรายคู่รองเท้า", () => {
    const stats = shoePainStats([
      run({ id: "1", shoe_slug: "novablast-5", duration_min: 60, cadence_spm: 166, gct_ms: 310, pain: "ตึงหน้าแข้งขวา" }),
      run({ id: "2", shoe_slug: "novablast-5", duration_min: 50, cadence_spm: 168, gct_ms: 300, pain: "ไม่มี" }),
      run({ id: "3", shoe_slug: "novablast-5", duration_min: 40, cadence_spm: 167, gct_ms: 305, pain: "ปวดหน้าแข้งขวา" }),
      run({ id: "4", shoe_slug: "new-balance-rebel-v5", duration_min: 40, cadence_spm: 170, gct_ms: 295, pain: "ไม่มีอาการบาดเจ็บ" }),
      run({ id: "5", shoe_slug: null, pain: "ตึงน่อง" }),
    ]);

    expect(stats).toHaveLength(2);
    expect(stats[0]).toEqual({
      shoeSlug: "novablast-5",
      totalRuns: 3,
      painRuns: 2,
      painRatePct: 67,
      avgDurationMin: 50,
      avgCadenceSpm: 167,
      avgGctMs: 305,
    });
    expect(stats[1]).toEqual({
      shoeSlug: "new-balance-rebel-v5",
      totalRuns: 1,
      painRuns: 0,
      painRatePct: 0,
      avgDurationMin: 40,
      avgCadenceSpm: 170,
      avgGctMs: 295,
    });
  });
});
