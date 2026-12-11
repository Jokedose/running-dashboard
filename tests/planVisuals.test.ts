import { describe, expect, test } from "bun:test";
import type { BodyComposition, DashboardData, InjuryStatus, RunLog, StrengthPlan, TrainingPlan } from "../src/types";
import { emptyData } from "../src/utils/data";
import { buildConsistencyHeatmap, buildGateSteps, buildPlanTrajectory, buildWeeklyHabits } from "../src/utils/planVisuals";

const TODAY = "2026-12-10"; // 2026-W50 (Thursday)

const data = (overrides: Partial<DashboardData>): DashboardData => ({ ...emptyData, ...overrides });

const makeRun = (overrides: Partial<RunLog>): RunLog =>
  ({
    id: `r-${Math.random().toString(36).slice(2, 8)}`,
    run_date: TODAY,
    session_type: "Easy run",
    laps: null,
    distance_km: 5,
    duration_min: 40,
    pace_sec_per_km: 480,
    avg_hr_bpm: 145,
    hr_max_bpm: 155,
    z1_percent: 10,
    z2_percent: 82,
    z3_percent: 6,
    z4_percent: 2,
    z5_percent: 0,
    sweet_spot_percent: null,
    drift_bpm: 2,
    decoupling_percent: 2,
    decoupling_pahr_percent: 2,
    trimp: 50,
    kcal_net: 300,
    kcal_source: "coros-device",
    pipeline_version: "1.0.0",
    cadence_spm: 170,
    power_w: null,
    gct_ms: null,
    stride_cm: null,
    temperature_c: null,
    humidity_percent: null,
    weather: null,
    shoe_slug: null,
    rpe: null,
    pain: null,
    note: null,
    ...overrides,
  }) as RunLog;

const makePlan = (overrides: Partial<TrainingPlan>): TrainingPlan =>
  ({
    id: `p-${Math.random().toString(36).slice(2, 8)}`,
    plan_date: TODAY,
    week_id: null,
    title: "Easy run",
    session_type: "Easy run",
    target_distance_km: null,
    target_duration_min: null,
    target_pace_sec_per_km: null,
    intensity: null,
    planned_shoe: null,
    priority: "normal",
    status: "planned",
    skip_reason: null,
    notes: null,
    created_at: null,
    ...overrides,
  }) as TrainingPlan;

const makeInjury = (overrides: Partial<InjuryStatus>): InjuryStatus =>
  ({
    injury_slug: "right-shin",
    title: "หน้าแข้งขวา",
    status: "HEALING",
    is_open: true,
    last_symptom_date: "2026-12-05",
    last_updated_date: "2026-12-08",
    trend: null,
    care: null,
    current_rule: null,
    tags: null,
    source_path: null,
    updated_at: null,
    ...overrides,
  }) as InjuryStatus;

describe("buildGateSteps", () => {
  test("handles empty data cleanly", () => {
    const steps = buildGateSteps(data({}), TODAY);
    expect(steps).toHaveLength(5);
    expect(steps.map((s) => [s.id, s.status])).toEqual([
      ["injury", "done"],
      ["consistency", "active"],
      ["long-60", "locked"],
      ["long-16k", "locked"],
      ["race-21k", "locked"],
    ]);
    expect(steps[1].badge).toBe("0/4 สัปดาห์");
  });

  test("marks Gate 0 blocked for OPEN injury and locks remaining gates", () => {
    const steps = buildGateSteps(
      data({
        injuries: [makeInjury({ status: "OPEN", is_open: true, last_symptom_date: "2026-12-08" })],
        runs: [makeRun({ run_date: "2026-12-01", duration_min: 30 })],
      }),
      TODAY,
    );
    expect(steps[0].status).toBe("blocked");
    expect(steps[0].badge).toContain("OPEN");
    expect(steps[0].badge).toContain("2 วัน");
    expect(steps[1].status).toBe("locked");
    expect(steps[2].status).toBe("locked");
    expect(steps[2].badge).toBe("ล่าสุด 30 นาที");
  });

  test("marks Gate 0 active for HEALING injury and falls back to last_updated_date", () => {
    const steps = buildGateSteps(
      data({
        injuries: [
          makeInjury({ status: "HEALING", is_open: true, last_symptom_date: null, last_updated_date: "2026-12-04" }),
        ],
      }),
      TODAY,
    );
    expect(steps[0].status).toBe("active");
    expect(steps[0].badge).toBe("HEALING · 6 วัน");
    expect(steps[1].status).toBe("locked");
  });

  test("counts consecutive completed/active ISO weeks with >= 3 runs/week", () => {
    // TODAY = 2026-12-10 (W50). Current week has only 1 run (incomplete),
    // but W49, W48, W47, W46 each have 3 runs -> 4 consecutive completed weeks!
    const runs: RunLog[] = [
      makeRun({ run_date: "2026-12-08" }), // W50 (1 run so far)
      // W49 (Nov 30 - Dec 6)
      makeRun({ run_date: "2026-11-30" }),
      makeRun({ run_date: "2026-12-02" }),
      makeRun({ run_date: "2026-12-05" }),
      // W48 (Nov 23 - Nov 29)
      makeRun({ run_date: "2026-11-24" }),
      makeRun({ run_date: "2026-11-26" }),
      makeRun({ run_date: "2026-11-28" }),
      // W47 (Nov 16 - Nov 22)
      makeRun({ run_date: "2026-11-17" }),
      makeRun({ run_date: "2026-11-19" }),
      makeRun({ run_date: "2026-11-21" }),
      // W46 (Nov 9 - Nov 15)
      makeRun({ run_date: "2026-11-10" }),
      makeRun({ run_date: "2026-11-12" }),
      makeRun({ run_date: "2026-11-14" }),
    ];
    const steps = buildGateSteps(data({ runs }), TODAY);
    expect(steps[1].status).toBe("done");
    expect(steps[1].badge).toBe("4/4 สัปดาห์");
    expect(steps[2].status).toBe("active");

    // Break W48 by keeping only 2 runs in W48 -> streak drops to 1 (only W49)
    const broken = runs.filter((r) => r.run_date !== "2026-11-28");
    const brokenSteps = buildGateSteps(data({ runs: broken }), TODAY);
    expect(brokenSteps[1].status).toBe("active");
    expect(brokenSteps[1].badge).toBe("1/4 สัปดาห์");
  });

  test("counts active week toward consistency streak once it reaches 3 runs", () => {
    const runs: RunLog[] = [
      // W50 (current active week has 3 runs)
      makeRun({ run_date: "2026-12-07" }),
      makeRun({ run_date: "2026-12-09" }),
      makeRun({ run_date: "2026-12-10" }),
      // W49 (3 runs)
      makeRun({ run_date: "2026-11-30" }),
      makeRun({ run_date: "2026-12-02" }),
      makeRun({ run_date: "2026-12-04" }),
      // Future run (should be ignored)
      makeRun({ run_date: "2026-12-11", distance_km: 25, duration_min: 180 }),
    ];
    const steps = buildGateSteps(data({ runs }), TODAY);
    expect(steps[1].badge).toBe("2/4 สัปดาห์");
    expect(steps[4].status).toBe("locked");
  });

  test("enforces 60-day window for 60 min gate and 90-day window for 16 km gate", () => {
    const runs: RunLog[] = [
      // Stale 70 min run (70 days before 2026-12-10 -> 2026-10-01)
      makeRun({ run_date: "2026-10-01", duration_min: 70, distance_km: 10 }),
      // Stale 17 km run (100 days before 2026-12-10 -> 2026-09-01)
      makeRun({ run_date: "2026-09-01", duration_min: 110, distance_km: 17 }),
      // Recent runs inside windows
      makeRun({ run_date: "2026-11-25", duration_min: 48, distance_km: 11.5 }),
    ];
    const steps = buildGateSteps(data({ runs }), TODAY);
    expect(steps[2].status).not.toBe("done");
    expect(steps[2].badge).toBe("ล่าสุด 48 นาที");
    expect(steps[3].status).not.toBe("done");
    expect(steps[3].badge).toBe("ล่าสุด 11.5 km");
  });

  test("unlocks Gate 4 as active when Gates 0-3 pass, and done at >= 21 km", () => {
    const runs: RunLog[] = [];
    // 4 weeks x 3 runs ending W50
    const dates = [
      "2026-11-16", "2026-11-18", "2026-11-20",
      "2026-11-23", "2026-11-25", "2026-11-27",
      "2026-11-30", "2026-12-02", "2026-12-04",
      "2026-12-07", "2026-12-09", "2026-12-10",
    ];
    for (const d of dates) runs.push(makeRun({ run_date: d, duration_min: 40, distance_km: 6 }));
    runs.push(makeRun({ run_date: "2026-12-06", duration_min: 95, distance_km: 16.5 }));

    const readySteps = buildGateSteps(data({ runs }), TODAY);
    expect(readySteps.slice(0, 4).every((s) => s.status === "done")).toBe(true);
    expect(readySteps[4].status).toBe("active");
    expect(readySteps[4].badge).toBe("สูงสุด 16.5 km");

    const halfDone = buildGateSteps(
      data({ runs: [...runs, makeRun({ run_date: "2026-12-10", duration_min: 145, distance_km: 21.1 })] }),
      TODAY,
    );
    expect(halfDone[4].status).toBe("done");
    expect(halfDone[4].badge).toBe("21.1 km ✓");
  });

  test("Gate 2 กรอง Interval, Z2 ต่ำ, และแยกเวลา Main จาก WU/CD เดิน", () => {
    const intervalIgnored = buildGateSteps(
      data({ runs: [makeRun({ session_type: "Interval", duration_min: 75, z2_percent: 85 })] }),
      TODAY,
    );
    expect(intervalIgnored[2].status).toBe("locked");
    expect(intervalIgnored[2].badge).toBe("ยังไม่มีข้อมูล");

    const lowZ2Ignored = buildGateSteps(
      data({ runs: [makeRun({ session_type: "Long run", duration_min: 75, z2_percent: 55 })] }),
      TODAY,
    );
    expect(lowZ2Ignored[2].badge).toBe("ยังไม่มีข้อมูล");

    const wuCdAdjusted = buildGateSteps(
      data({ runs: [makeRun({ session_type: "Long run", duration_min: 62, z2_percent: 82 })] }),
      TODAY,
    );
    expect(wuCdAdjusted[2].badge).toBe("ล่าสุด 62 นาที");

    const mainLapPassed = buildGateSteps(
      data({
        runs: [
          makeRun({
            session_type: "Long run",
            duration_min: 70,
            z2_percent: 82,
            laps: [
              { i: 1, start_s: 0, elapsed_s: 300, distance_km: 0.4, avg_hr: 120, max_hr: 130, pace_s: 750, z1: 100, z2: 0, z3: 0, z4: 0, z5: 0, cadence_spm: 120, kind: "steady" },
              { i: 2, start_s: 300, elapsed_s: 3600, distance_km: 5.5, avg_hr: 147, max_hr: 152, pace_s: 654, z1: 5, z2: 85, z3: 10, z4: 0, z5: 0, cadence_spm: 168, kind: "steady" },
              { i: 3, start_s: 3900, elapsed_s: 300, distance_km: 0.4, avg_hr: 125, max_hr: 135, pace_s: 750, z1: 100, z2: 0, z3: 0, z4: 0, z5: 0, cadence_spm: 118, kind: "steady" },
            ],
          }),
        ],
      }),
      TODAY,
    );
    expect(mainLapPassed[2].badge).toBe("60/60 นาที");
  });
});

describe("buildPlanTrajectory", () => {
  test("returns empty array when no runs or plans exist", () => {
    expect(buildPlanTrajectory(data({}), TODAY)).toEqual([]);
  });

  test("combines runs and plans, parses minutes fallbacks, and marks today's week", () => {
    const plan: TrainingPlan[] = [
      // W49: Rest day (ignored) + interval with 400m (should NOT parse 400!) + Easy 35 min
      makePlan({ plan_date: "2026-12-01", session_type: "Rest", title: "Rest" }),
      makePlan({ plan_date: "2026-12-03", session_type: "VO2", title: "6 x 400 m", notes: "รายการซ้อม: WU 10 นาที + 6 x 400 m + CD 10 นาที\nเกณฑ์ผ่าน: ไม่เจ็บใน 5 นาที" }),
      makePlan({ plan_date: "2026-12-05", session_type: "Long run", title: "Long 45 นาที" }),
      // W50 (today week): range 60-70 นาที -> 65
      makePlan({ plan_date: "2026-12-13", session_type: "Long run (60-70 นาที)", title: "Long run" }),
      // W52 (gap week W51 in between): distance fallback 12 km * 450s/km = 90 min
      makePlan({
        plan_date: "2026-12-27",
        session_type: "Long run",
        title: "Long 12K",
        target_distance_km: 12,
        target_pace_sec_per_km: 450,
      }),
    ];
    const runs: RunLog[] = [
      makeRun({ run_date: "2026-12-02", duration_min: 30 }),
      makeRun({ run_date: "2026-12-06", duration_min: 48 }),
      makeRun({ run_date: "2026-12-09", duration_min: 52 }),
    ];

    const series = buildPlanTrajectory(data({ plan, runs }), TODAY);
    expect(series.map((p) => p.label)).toEqual(["W49", "W50", "W51", "W52"]);

    const w49 = series[0];
    expect(w49.plannedLongMin).toBe(45);
    expect(w49.actualLongMin).toBe(48);
    expect(w49.isTodayWeek).toBe(false);

    const w50 = series[1];
    expect(w50.isTodayWeek).toBe(true);
    expect(w50.plannedLongMin).toBe(65);
    expect(w50.actualLongMin).toBe(52);

    const w51 = series[2];
    expect(w51.plannedLongMin).toBeNull();
    expect(w51.actualLongMin).toBeNull();

    const w52 = series[3];
    expect(w52.plannedLongMin).toBe(90);
    expect(w52.actualLongMin).toBeNull();
  });

  test("caps trajectory to [-8, +8] weeks window when distant weeks exist", () => {
    const plan = [
      makePlan({ plan_date: "2026-07-01", target_duration_min: 30 }), // > 8 weeks before
      makePlan({ plan_date: "2026-11-15", target_duration_min: 50 }), // W46
      makePlan({ plan_date: "2027-04-01", target_duration_min: 120 }), // > 8 weeks after
    ];
    const series = buildPlanTrajectory(data({ plan }), TODAY);
    expect(series[0].isoWeek).toBe("2026-W46");
    expect(series[series.length - 1].isoWeek).toBe("2026-W50");
    expect(series.some((p) => p.isTodayWeek)).toBe(true);
  });

  test("parses hours + minutes and target_duration_min accurately", () => {
    const plan = [
      makePlan({ plan_date: "2026-12-10", title: "Long 1 ชม. 15 นาที" }),
      makePlan({ plan_date: "2026-12-11", target_duration_min: 80 }),
    ];
    const series = buildPlanTrajectory(data({ plan }), TODAY);
    expect(series).toHaveLength(1);
    expect(series[0].plannedLongMin).toBe(80);
  });
});

describe("buildConsistencyHeatmap", () => {
  test("builds 12x7 Mon-Sun matrix ending on Sunday of today's ISO week", () => {
    // TODAY = 2026-12-10 (Thursday of W50 -> Mon 2026-12-07 .. Sun 2026-12-13)
    const matrix = buildConsistencyHeatmap([], TODAY);
    expect(matrix).toHaveLength(12);
    for (const col of matrix) expect(col).toHaveLength(7);

    const lastCol = matrix[11];
    expect(lastCol[0].date).toBe("2026-12-07"); // Mon
    expect(lastCol[3].date).toBe("2026-12-10"); // Thu (today)
    expect(lastCol[6].date).toBe("2026-12-13"); // Sun

    expect(lastCol[3].status).toBe("empty");
    expect(lastCol[4].status).toBe("future");
    expect(lastCol[6].status).toBe("future");
  });

  test("classifies good, warn, pain, empty, and future cells accurately", () => {
    const runs: RunLog[] = [
      // Good controlled run (Z2 = 80%, Z4+Z5 = 5%, no pain)
      makeRun({ run_date: "2026-12-07", duration_min: 40, z2_percent: 80, z4_percent: 5, z5_percent: 0, pain: "-" }),
      // Warn via Z4+Z5 >= 25%
      makeRun({ run_date: "2026-12-08", duration_min: 35, z2_percent: 72, z4_percent: 20, z5_percent: 5, pain: "ไม่มี" }),
      // Warn via Z2 < 70%
      makeRun({ run_date: "2026-12-09", duration_min: 30, z2_percent: 65, z4_percent: 10, z5_percent: 0, pain: null }),
      // Pain overrides good/warn on same day
      makeRun({ run_date: "2026-12-10", duration_min: 20, z2_percent: 90, z4_percent: 0, z5_percent: 0, pain: null }),
      makeRun({ run_date: "2026-12-10", duration_min: 25, z2_percent: 85, z4_percent: 0, z5_percent: 0, pain: "ตึงหน้าแข้ง 3/10" }),
    ];

    const matrix = buildConsistencyHeatmap(runs, TODAY, 4);
    expect(matrix).toHaveLength(4);

    const w50 = matrix[3];
    expect(w50[0].status).toBe("good");
    expect(w50[0].runsCount).toBe(1);
    expect(w50[0].totalMin).toBe(40);
    expect(w50[0].tooltip).toContain("คุมดี");

    expect(w50[1].status).toBe("warn");
    expect(w50[1].tooltip).toContain("หลุดโซน");

    expect(w50[2].status).toBe("warn");

    expect(w50[3].status).toBe("pain");
    expect(w50[3].runsCount).toBe(2);
    expect(w50[3].totalMin).toBe(45);
    expect(w50[3].tooltip).toContain("มีอาการ");

    expect(w50[4].status).toBe("future");
    expect(w50[4].tooltip).toContain("ยังไม่ถึง");
  });
});

const makeStrength = (overrides: Partial<StrengthPlan>): StrengthPlan =>
  ({
    id: `s-${Math.random().toString(36).slice(2, 8)}`,
    plan_date: TODAY,
    session_type: "Session D",
    planned_moves: null,
    status: "planned",
    actual_moves: null,
    notes: null,
    created_at: null,
    ...overrides,
  }) as StrengthPlan;

const makeBodyRow = (measured_date: string, weight_kg = 74.6): BodyComposition =>
  ({
    id: `b-${measured_date}`,
    measured_date,
    weight_kg,
    bmi: null,
    body_score: null,
    body_fat_pct: null,
    body_fat_mass_kg: null,
    subcutaneous_fat_pct: null,
    visceral_fat_level: null,
    muscle_mass_kg: null,
    muscle_pct: null,
    skeletal_muscle_kg: null,
    body_water_pct: null,
    protein_mass_kg: null,
    bone_mineral_kg: null,
    fat_free_mass_kg: null,
    bmr_kcal: 1601,
    body_age: null,
    source: "scale-ocr",
  }) as BodyComposition;

describe("buildWeeklyHabits", () => {
  test("counts current ISO week runs and done strength sessions plus weigh-in freshness", () => {
    // TODAY = 2026-12-10 (Thu of 2026-W50: Mon 2026-12-07 .. Sun 2026-12-13)
    const runs: RunLog[] = [
      makeRun({ run_date: "2026-12-06" }), // W49 Sun -> excluded
      makeRun({ run_date: "2026-12-07" }), // W50 Mon -> counted
      makeRun({ run_date: "2026-12-09" }), // W50 Wed -> counted
      makeRun({ run_date: "2026-12-11" }), // future (> TODAY) -> excluded
    ];
    const strengthPlan: StrengthPlan[] = [
      makeStrength({ plan_date: "2026-12-06", status: "done" }), // W49 -> excluded
      makeStrength({ plan_date: "2026-12-08", status: "done" }), // W50 done -> counted
      makeStrength({ plan_date: "2026-12-10", status: "planned" }), // not done -> excluded
      makeStrength({ plan_date: "2026-12-12", status: "skipped" }), // skipped -> excluded
    ];
    const body: BodyComposition[] = [
      makeBodyRow("2026-11-20", 75.5),
      makeBodyRow("2026-12-08", 74.6),
    ];

    const habits = buildWeeklyHabits(data({ runs, strengthPlan, body }), TODAY);
    expect(habits.isoWeek).toBe("2026-W50");
    expect(habits.weekLabel).toBe("W50");
    expect(habits.runsDone).toBe(2);
    expect(habits.runsTarget).toBe(3);
    expect(habits.strengthDone).toBe(1);
    expect(habits.strengthTarget).toBe(2);
    expect(habits.daysSinceWeighIn).toBe(2);
    expect(habits.weighInOk).toBe(true);
    expect(habits.latestWeightKg).toBe(74.6);
  });

  test("marks weighInOk false when weigh-in is missing or older than 7 days", () => {
    const emptyHabits = buildWeeklyHabits(data({}), TODAY);
    expect(emptyHabits.runsDone).toBe(0);
    expect(emptyHabits.strengthDone).toBe(0);
    expect(emptyHabits.daysSinceWeighIn).toBeNull();
    expect(emptyHabits.weighInOk).toBe(false);

    const staleHabits = buildWeeklyHabits(
      data({ body: [makeBodyRow("2026-12-02", 75.0)] }),
      TODAY,
    );
    expect(staleHabits.daysSinceWeighIn).toBe(8);
    expect(staleHabits.weighInOk).toBe(false);
  });
});
