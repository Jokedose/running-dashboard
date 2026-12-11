import { describe, expect, test } from "bun:test";
import type { RunLog } from "../types";
import { buildEfTrend, computeEf } from "../src/utils/efTrend";

const run = (overrides: Partial<RunLog>): RunLog =>
  ({
    id: "r1",
    run_date: "2026-10-08",
    session_type: "Easy run",
    laps: null,
    distance_km: 3.5,
    duration_min: 40,
    pace_sec_per_km: 670,
    avg_hr_bpm: 148,
    hr_max_bpm: 158,
    z1_percent: 10,
    z2_percent: 85,
    z3_percent: 5,
    z4_percent: 0,
    z5_percent: 0,
    sweet_spot_percent: null,
    drift_bpm: 2,
    decoupling_percent: 1.5,
    decoupling_pahr_percent: 1.8,
    trimp: 65,
    kcal_net: 390,
    kcal_source: "coros-device",
    pipeline_version: "2.3.0",
    cadence_spm: 169,
    power_w: 120,
    gct_ms: 300,
    stride_cm: 60,
    temperature_c: 29,
    humidity_percent: 70,
    weather: null,
    shoe_slug: "new-balance-rebel-v5",
    rpe: "4",
    pain: "ไม่มี",
    note: null,
    ...overrides,
  }) as RunLog;

describe("computeEf", () => {
  test("คำนวณ Aerobic Efficiency (1000/pace)/HR*100 ถูกต้อง", () => {
    // 10:00/km (600s) @ 147 bpm -> (1000/600)/147*100 = 1.1337 -> 1.13
    expect(computeEf(600, 147)).toBe(1.13);
    expect(computeEf(0, 147)).toBeNull();
    expect(computeEf(600, 0)).toBeNull();
    expect(computeEf(null, 147)).toBeNull();
  });
});

describe("buildEfTrend", () => {
  test("กรองเฉพาะ Easy + Long run และคำนวณ rolling average 4 ครั้ง", () => {
    const runs = [
      run({ id: "1", run_date: "2026-08-01", session_type: "Easy run", pace_sec_per_km: 700, avg_hr_bpm: 150 }), // 0.95
      run({ id: "2", run_date: "2026-08-02", session_type: "Interval", pace_sec_per_km: 420, avg_hr_bpm: 175 }), // excluded
      run({ id: "3", run_date: "2026-08-04", session_type: "Long run", pace_sec_per_km: 680, avg_hr_bpm: 148 }), // 0.99
      run({ id: "4", run_date: "2026-08-06", session_type: "Easy run", pace_sec_per_km: 660, avg_hr_bpm: 147 }), // 1.03
      run({ id: "5", run_date: "2026-08-08", session_type: "Long run", pace_sec_per_km: 640, avg_hr_bpm: 146 }), // 1.07
    ];

    const res = buildEfTrend(runs);
    expect(res.points).toHaveLength(4);
    expect(res.points.map((p) => p.ef)).toEqual([0.95, 0.99, 1.03, 1.07]);
    expect(res.rollingEf).toBe(1.01);
    expect(res.bestEf).toBe(1.07);
    expect(res.trendDirection).toBe("insufficient");
  });

  test("ตรวจทิศทางแนวโน้มขึ้นเมื่อ 4 ครั้งหลังสูงกว่า 4 ครั้งก่อน >= 1.5%", () => {
    const runs = [
      run({ id: "1", run_date: "2026-08-01", pace_sec_per_km: 700, avg_hr_bpm: 150 }), // 0.95
      run({ id: "2", run_date: "2026-08-03", pace_sec_per_km: 700, avg_hr_bpm: 150 }), // 0.95
      run({ id: "3", run_date: "2026-08-05", pace_sec_per_km: 700, avg_hr_bpm: 150 }), // 0.95
      run({ id: "4", run_date: "2026-08-07", pace_sec_per_km: 700, avg_hr_bpm: 150 }), // 0.95
      run({ id: "5", run_date: "2026-08-10", pace_sec_per_km: 620, avg_hr_bpm: 146 }), // 1.10
      run({ id: "6", run_date: "2026-08-12", pace_sec_per_km: 620, avg_hr_bpm: 146 }), // 1.10
      run({ id: "7", run_date: "2026-08-14", pace_sec_per_km: 620, avg_hr_bpm: 146 }), // 1.10
      run({ id: "8", run_date: "2026-08-16", pace_sec_per_km: 620, avg_hr_bpm: 146 }), // 1.10
    ];

    const res = buildEfTrend(runs);
    expect(res.trendDirection).toBe("up");
    expect(res.trendDeltaPct).toBeGreaterThan(10);
  });

  test("รองรับกรณีไม่มีข้อมูล", () => {
    const res = buildEfTrend([]);
    expect(res.points).toHaveLength(0);
    expect(res.latestEf).toBeNull();
    expect(res.trendDirection).toBe("insufficient");
  });

  test("แยกลัพธ์เฉพาะช่วง Main เมื่อไฟล์มี structural walk WU/CD laps", () => {
    const res = buildEfTrend([
      run({
        id: "main-only",
        run_date: "2026-12-10",
        pace_sec_per_km: 724,
        avg_hr_bpm: 146,
        laps: [
          { i: 1, start_s: 0, elapsed_s: 300, distance_km: 0.4, avg_hr: 125, max_hr: 141, pace_s: 742, z1: 96, z2: 4, z3: 0, z4: 0, z5: 0, cadence_spm: 122, kind: "steady" },
          { i: 2, start_s: 300, elapsed_s: 1800, distance_km: 2.59, avg_hr: 151, max_hr: 163, pace_s: 694, z1: 3, z2: 58, z3: 39, z4: 0, z5: 0, cadence_spm: 161, kind: "steady" },
          { i: 3, start_s: 2100, elapsed_s: 300, distance_km: 0.33, avg_hr: 137, max_hr: 162, pace_s: 917, z1: 79, z2: 21, z3: 0, z4: 0, z5: 0, cadence_spm: 114, kind: "steady" },
        ],
      }),
    ]);
    expect(res.points).toHaveLength(1);
    expect(res.points[0].includesWalkWuCd).toBe(false);
    expect(res.points[0].paceSecPerKm).toBe(695);
    expect(res.points[0].avgHrBpm).toBe(151);
  });
});
