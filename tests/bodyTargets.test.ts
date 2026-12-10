import { describe, expect, test } from "bun:test";
import type { BodyComposition, RunnerProfile } from "../src/types";
import { computeDynamicBodyTargets, simulateHalfMarathon } from "../src/utils/bodyTargets";
import { DEFAULT_PROFILE } from "../src/utils/evaluate";

const TODAY = "2026-12-10";

const makeBody = (overrides: Partial<BodyComposition>): BodyComposition =>
  ({
    id: `body-${overrides.measured_date ?? TODAY}`,
    measured_date: TODAY,
    weight_kg: 74.6,
    bmi: 25.4,
    body_score: 75,
    body_fat_pct: 22.5,
    body_fat_mass_kg: 16.8,
    subcutaneous_fat_pct: 19.7,
    visceral_fat_level: 9,
    muscle_mass_kg: 54.6,
    muscle_pct: 73.2,
    skeletal_muscle_kg: 32.0,
    body_water_pct: 56.4,
    protein_mass_kg: 11.4,
    bone_mineral_kg: 3.1,
    fat_free_mass_kg: 57.8,
    bmr_kcal: 1601,
    body_age: 34,
    source: "scale-ocr",
    ...overrides,
  }) as BodyComposition;

const makeProfile = (overrides: Partial<RunnerProfile> = {}): RunnerProfile => ({
  ...DEFAULT_PROFILE,
  weight_kg: 72.0,
  ...overrides,
});

describe("computeDynamicBodyTargets", () => {
  test("computes dynamic BMR/TDEE, intake, protein, and fresh status from latest weigh-in by measured_date desc", () => {
    // Unsorted array: latest measured_date is TODAY (2026-12-10)
    const rows = [
      makeBody({ measured_date: "2026-11-25", weight_kg: 76.0, bmr_kcal: 1585 }),
      makeBody({ measured_date: TODAY, weight_kg: 74.6, bmr_kcal: 1601 }),
      makeBody({ measured_date: "2026-12-03", weight_kg: 75.0, bmr_kcal: 1595 }),
    ];

    const res = computeDynamicBodyTargets(rows, makeProfile(), TODAY);

    expect(res.weightKg).toBe(74.6);
    expect(res.bmrKcal).toBe(1601);
    expect(res.restTdee).toBe(Math.round(1601 * 1.35)); // 2161
    expect(res.easyRunTdee).toBe(2161 + 350); // 2511
    expect(res.longRunTdee).toBe(2161 + 650); // 2811
    expect(res.targetIntakeRest).toBe(2161 - 375); // 1786
    expect(res.proteinTargetG).toBe(Math.round(74.6 * 1.8)); // 134
    expect(res.measuredDate).toBe(TODAY);
    expect(res.daysSinceWeighIn).toBe(0);
    expect(res.weighInStale).toBe(false);
    expect(res.usedProfileWeightFallback).toBe(false);
    expect(res.usedDefaultBmrFallback).toBe(false);
  });

  test("falls back to profile.weight_kg and 1577 BMR when body is empty or fields are null", () => {
    const emptyRes = computeDynamicBodyTargets([], makeProfile({ weight_kg: 70 }), TODAY);
    expect(emptyRes.weightKg).toBe(70);
    expect(emptyRes.bmrKcal).toBe(1577);
    expect(emptyRes.restTdee).toBe(Math.round(1577 * 1.35)); // 2129
    expect(emptyRes.easyRunTdee).toBe(2129 + 350);
    expect(emptyRes.longRunTdee).toBe(2129 + 650);
    expect(emptyRes.targetIntakeRest).toBe(2129 - 375);
    expect(emptyRes.proteinTargetG).toBe(Math.round(70 * 1.8)); // 126
    expect(emptyRes.daysSinceWeighIn).toBeNull();
    expect(emptyRes.weighInStale).toBe(true);
    expect(emptyRes.usedProfileWeightFallback).toBe(true);
    expect(emptyRes.usedDefaultBmrFallback).toBe(true);

    const partialRow = [makeBody({ measured_date: "2026-12-08", weight_kg: null, bmr_kcal: null })];
    const partialRes = computeDynamicBodyTargets(partialRow, makeProfile({ weight_kg: 68.5 }), TODAY);
    expect(partialRes.weightKg).toBe(68.5);
    expect(partialRes.bmrKcal).toBe(1577);
    expect(partialRes.daysSinceWeighIn).toBe(2);
    expect(partialRes.weighInStale).toBe(false);
  });

  test("handles missing body and null profile cleanly", () => {
    const res = computeDynamicBodyTargets([], null, TODAY);
    expect(res.weightKg).toBeNull();
    expect(res.bmrKcal).toBe(1577);
    expect(res.restTdee).toBe(2129);
    expect(res.proteinTargetG).toBeNull();
    expect(res.daysSinceWeighIn).toBeNull();
    expect(res.weighInStale).toBe(true);
  });

  test("marks weigh-in stale only when daysSinceWeighIn > 7", () => {
    const day7 = computeDynamicBodyTargets([makeBody({ measured_date: "2026-12-03" })], null, TODAY);
    expect(day7.daysSinceWeighIn).toBe(7);
    expect(day7.weighInStale).toBe(false);

    const day8 = computeDynamicBodyTargets([makeBody({ measured_date: "2026-12-02" })], null, TODAY);
    expect(day8.daysSinceWeighIn).toBe(8);
    expect(day8.weighInStale).toBe(true);
  });
});

describe("simulateHalfMarathon", () => {
  test("models ~2.5s/km gain per 1kg lost and relative ground impact reduction", () => {
    const sim = simulateHalfMarathon({
      currentWeightKg: 74.6,
      targetWeightKg: 68,
      basePaceSecPerKm: 600, // 10:00/km -> 211.0 min
    });

    // 6.6 kg lost * 2.5s/km = 16.5s/km -> 583.5s/km
    expect(sim.projectedPaceSecPerKm).toBe(583.5);
    expect(sim.projected21kMin).toBe(205.2);
    expect(sim.timeSavedMin).toBe(5.8);
    // (6.6 / 74.6) * 100 = 8.847 -> 8.8%
    expect(sim.impactReductionPct).toBe(8.8);
    expect(sim.beatsCutoff240).toBe(true);
    expect(sim.beatsCutoff210).toBe(true);
  });

  test("returns zero gain and impact reduction when target equals current weight", () => {
    const sim = simulateHalfMarathon({
      currentWeightKg: 70,
      targetWeightKg: 70,
      basePaceSecPerKm: 600,
    });

    expect(sim.projectedPaceSecPerKm).toBe(600);
    expect(sim.projected21kMin).toBe(211);
    expect(sim.timeSavedMin).toBe(0);
    expect(sim.impactReductionPct).toBe(0);
    expect(sim.beatsCutoff240).toBe(true);
    expect(sim.beatsCutoff210).toBe(false);
  });

  test("evaluates cutoff thresholds accurately (<= 240 and <= 210)", () => {
    const slow = simulateHalfMarathon({
      currentWeightKg: 75,
      targetWeightKg: 75,
      basePaceSecPerKm: 690, // 11:30/km -> 242.65 min > 240
    });
    expect(slow.projected21kMin).toBe(242.7);
    expect(slow.beatsCutoff240).toBe(false);
    expect(slow.beatsCutoff210).toBe(false);

    const under240 = simulateHalfMarathon({
      currentWeightKg: 75,
      targetWeightKg: 70,
      basePaceSecPerKm: 690, // -12.5s/km -> 677.5s -> 238.3 min <= 240
    });
    expect(under240.beatsCutoff240).toBe(true);
    expect(under240.beatsCutoff210).toBe(false);
  });

  test("clamps extreme weight differentials safely", () => {
    const extreme = simulateHalfMarathon({
      currentWeightKg: 140,
      targetWeightKg: 45,
      basePaceSecPerKm: 240,
    });
    expect(extreme.projectedPaceSecPerKm).toBeGreaterThanOrEqual(180);
    expect(extreme.projected21kMin).toBeGreaterThan(0);
  });
});
