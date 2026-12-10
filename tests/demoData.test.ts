import { describe, expect, test } from "bun:test";
import { buildDemoData } from "../src/data/demoData";
import { computeDynamicBodyTargets } from "../src/utils/bodyTargets";
import { buildTrainingContext, diffDays } from "../src/utils/context";
import { DEFAULT_CRITERIA, DEFAULT_GATE_RULES } from "../src/utils/evaluate";
import { buildConsistencyHeatmap, buildGateSteps, buildPlanTrajectory, buildWeeklyHabits } from "../src/utils/planVisuals";
import { painLevel } from "../src/utils/session";
import { shoePainStats } from "../src/utils/shoePain";
import { strengthAdherenceCheck, strengthWeekBuckets } from "../src/utils/strength";
import { LOW_CTL_THRESHOLD, loadSummary } from "../src/utils/summary";

const TODAY = "2026-12-10";

describe("buildDemoData", () => {
  const demo = buildDemoData(TODAY);

  test("populates all DashboardData sections with realistic scenario anchored to today", () => {
    expect(demo.daily).toHaveLength(14);
    const todayRow = demo.daily.find((d) => d.log_date === TODAY);
    expect(todayRow).toBeDefined();
    expect(todayRow?.sleep_minutes).toBe(273);
    expect(todayRow?.recovery_percent).toBeGreaterThan(0);
    expect(todayRow?.hrv_avg_ms).toBeGreaterThan(0);
    expect(todayRow?.load_ratio).toBeGreaterThan(1.3);

    expect(demo.runs).toHaveLength(14);
    expect(demo.runs.every((r) => r.run_date <= TODAY)).toBe(true);

    const rebelRuns = demo.runs.filter((r) => r.shoe_slug === "new-balance-rebel-v5");
    expect(rebelRuns).toHaveLength(3);
    expect(rebelRuns.every((r) => painLevel(r.pain) === "none")).toBe(true);
    expect(rebelRuns.some((r) => (r.z4_percent ?? 0) + (r.z5_percent ?? 0) >= 25)).toBe(true);

    expect(demo.injuries).toHaveLength(1);
    expect(demo.injuries[0].injury_slug).toBe("right-shin");
    expect(demo.injuries[0].status).toBe("OPEN");
    expect(demo.injuries[0].is_open).toBe(true);
    expect(demo.injuries[0].trend).toBeTruthy();
    expect(demo.injuries[0].care).toBeTruthy();
    expect(demo.injuries[0].current_rule).toBeTruthy();

    expect(demo.phases).toHaveLength(4);
    expect(demo.phases.map((p) => p.phase_name)).toEqual([
      "Phase 0: RTR & ปลดล็อกขา",
      "Phase 1: 10K Base",
      "Phase 2: Half Build",
      "Phase 3: Taper & 21.1K",
    ]);

    expect(demo.raceGoals).toHaveLength(2);
    expect(diffDays(TODAY, demo.raceGoals[0].race_date)).toBe(31);
    expect(diffDays(TODAY, demo.raceGoals[1].race_date)).toBe(210);

    expect(demo.trainingLoad).toHaveLength(35);
    const latestLoad = demo.trainingLoad[demo.trainingLoad.length - 1];
    expect(latestLoad.day).toBe(TODAY);
    expect(latestLoad.ctl).toBeCloseTo(5.0, 1);
    expect(latestLoad.ctl!).toBeLessThan(LOW_CTL_THRESHOLD);
    expect(latestLoad.acwr).toBeCloseTo(3.46, 2);

    expect(demo.gear).toHaveLength(3);
    expect(demo.body.length).toBeGreaterThanOrEqual(4);
    const latestDemoBody = demo.body[demo.body.length - 1];
    expect(latestDemoBody.measured_date).toBe(TODAY);
    expect(latestDemoBody.weight_kg).toBe(74.6);
    expect(latestDemoBody.bmr_kcal).toBe(1601);
    expect(demo.profile?.weight_kg).toBe(74.6);
    expect(demo.weekly.length).toBeGreaterThanOrEqual(6);
    expect(demo.monthly.length).toBeGreaterThanOrEqual(2);
    expect(demo.intensity).toHaveLength(6);
    expect(demo.energy).toHaveLength(6);
    expect(demo.profile?.easy_hr_min).toBe(144);
    expect(demo.criteria).toEqual(DEFAULT_CRITERIA);
    expect(demo.gateRules).toEqual(DEFAULT_GATE_RULES);
  });

  test("runs cleanly through buildGateSteps", () => {
    const steps = buildGateSteps(demo, TODAY);
    expect(steps).toHaveLength(5);
    expect(steps[0].id).toBe("injury");
    expect(steps[0].status).toBe("blocked");
    expect(steps[0].badge).toContain("OPEN");
    expect(steps.slice(1).every((s) => s.status === "locked")).toBe(true);
  });

  test("runs cleanly through buildPlanTrajectory with past actuals and future progression", () => {
    const trajectory = buildPlanTrajectory(demo, TODAY);
    expect(trajectory.length).toBeGreaterThanOrEqual(11);

    const todayPoint = trajectory.find((p) => p.isTodayWeek);
    expect(todayPoint).toBeDefined();
    expect(todayPoint?.plannedLongMin).toBe(40);

    const pastWithActual = trajectory.filter((p) => p.isoWeek <= todayPoint!.isoWeek && p.actualLongMin != null);
    expect(pastWithActual.length).toBeGreaterThanOrEqual(5);

    const futurePlanned = trajectory
      .filter((p) => p.isoWeek > todayPoint!.isoWeek && p.plannedLongMin != null)
      .map((p) => p.plannedLongMin as number);
    expect(futurePlanned.length).toBe(6);
    expect(futurePlanned[0]).toBe(42);
    expect(futurePlanned[futurePlanned.length - 1]).toBe(55);
  });

  test("runs cleanly through buildConsistencyHeatmap with good, warn, pain, empty, and future cells", () => {
    const matrix = buildConsistencyHeatmap(demo.runs, TODAY, 12);
    expect(matrix).toHaveLength(12);
    for (const col of matrix) expect(col).toHaveLength(7);

    const statuses = new Set(matrix.flat().map((cell) => cell.status));
    expect(statuses.has("good")).toBe(true);
    expect(statuses.has("warn")).toBe(true);
    expect(statuses.has("pain")).toBe(true);
    expect(statuses.has("empty")).toBe(true);
    expect(statuses.has("future")).toBe(true);
  });

  test("triggers strengthAdherenceCheck Reality Check cleanly", () => {
    const buckets = strengthWeekBuckets(demo.strengthPlan, TODAY, 8);
    const check = strengthAdherenceCheck(buckets);
    expect(check.needsDownsize).toBe(true);
    expect(check.adherencePct).not.toBeNull();
    expect(check.adherencePct!).toBeLessThan(25);
    expect(check.weeksChecked).toBe(4);
  });

  test("runs cleanly through shoePainStats across all 3 shoes", () => {
    const stats = shoePainStats(demo.runs);
    expect(stats).toHaveLength(3);

    const novablast = stats.find((s) => s.shoeSlug === "novablast-5");
    const rebel = stats.find((s) => s.shoeSlug === "new-balance-rebel-v5");
    const xtep = stats.find((s) => s.shoeSlug === "xtep-2000-km-3");

    expect(novablast?.painRuns).toBe(2);
    expect(rebel?.totalRuns).toBe(3);
    expect(rebel?.painRuns).toBe(0);
    expect(xtep?.painRuns).toBe(0);
  });

  test("activates TrainingContext gate and Load Low-CTL Guardrail", () => {
    const ctx = buildTrainingContext(demo, TODAY);
    expect(ctx.phase?.phase_name).toBe("Phase 0: RTR & ปลดล็อกขา");
    expect(ctx.openInjury?.injury_slug).toBe("right-shin");
    expect(ctx.todayPlan?.plan_date).toBe(TODAY);
    expect(ctx.gate?.severity).toBe("caution");

    const latestLoad = demo.trainingLoad[demo.trainingLoad.length - 1];
    const summary = loadSummary({
      acwr: latestLoad.acwr,
      zoneLabel: "เสี่ยงบาดเจ็บ (>1.5)",
      zoneTone: "hot",
      tsb: latestLoad.tsb,
      ctl: latestLoad.ctl,
      openInjuries: demo.injuries.filter((i) => i.is_open).length,
      hasEnoughHistory: demo.trainingLoad.length >= 28,
      usingTrimp: true,
    });
    expect(summary.badge).toBe("Low-CTL Guardrail");
    expect(summary.tone).toBe("warn");

    const bodyTargets = computeDynamicBodyTargets(demo.body, demo.profile, TODAY);
    expect(bodyTargets.weightKg).toBe(74.6);
    expect(bodyTargets.bmrKcal).toBe(1601);
    expect(bodyTargets.weighInStale).toBe(false);

    const habits = buildWeeklyHabits(demo, TODAY);
    expect(habits.daysSinceWeighIn).toBe(0);
    expect(habits.weighInOk).toBe(true);
  });
});
