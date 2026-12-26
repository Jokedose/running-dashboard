import { describe, expect, test } from "bun:test";
import type { BodyComposition } from "../src/types";
import { emptyData } from "../src/utils/data";
import { beerImpact, buildFatLoss, buildStages, fatLossSummary, homeScaleRows } from "../src/utils/fatLoss";

const row = (measured_date: string, weight_kg: number, muscle_mass_kg = 54, extra: Partial<BodyComposition> = {}) =>
  ({ id: measured_date, measured_date, weight_kg, muscle_mass_kg, body_fat_mass_kg: 17, visceral_fat_level: 10, bmr_kcal: 1600, source: "ocr-agent", ...extra }) as BodyComposition;

const body = [row("2026-06-13", 70), row("2026-06-20", 71), row("2026-08-18", 60, 54, { source: "tanita-dc-360-hospital" }), row("2026-12-15", 74), row("2026-12-24", 75)];

describe("buildFatLoss", () => {
  test("averages the last 14 days and ignores the hospital scale", () => {
    const model = buildFatLoss({ ...emptyData, body }, "2026-12-24");
    expect(homeScaleRows(body)).toHaveLength(4);
    expect(model.current.weightKg).toBe(74.5);
    expect(model.baseline.weightKg).toBe(70.5);
    expect(model.stages.map((stage) => stage.targetKg)).toEqual([70.5, 67.5, 63]);
    expect(model.stages[0]).toMatchObject({ progressPct: 0, weeks: { min: 10, max: 14 } });
  });

  test("progress is measured from the fixed plan start", () => {
    const model = buildFatLoss({ ...emptyData, body: [...body, row("2027-02-01", 72.5)] }, "2027-02-01");
    expect(model.stages[0].progressPct).toBe(50);
  });

  test("falls back to the latest weigh-in when the window is empty", () => {
    const model = buildFatLoss({ ...emptyData, body }, "2027-01-30");
    expect(model.current.weightKg).toBe(75);
    expect(model.daysSinceWeighIn).toBe(37);
  });

  test("flags fast loss, falling muscle and repeated low HRV", () => {
    const rows = [row("2027-01-05", 75, 54), row("2027-01-25", 73.6, 53.5), row("2027-01-30", 73.4, 53)];
    const daily = ["2027-01-29", "2027-01-30"].map((log_date) => ({ id: log_date, log_date, tags: ["hrv-low"] }) as never);
    const model = buildFatLoss({ ...emptyData, body: rows, daily }, "2027-01-30");
    expect(model.guardrails.map((guard) => guard.tone)).toEqual(["hot", "hot", "hot"]);
  });

  test("no weigh-ins gives an empty state, not NaN", () => {
    const model = buildFatLoss(emptyData, "2026-12-24");
    expect(model.stages).toEqual([]);
    expect(fatLossSummary(model).headline).toContain("ยังไม่มีผลชั่ง");
  });
});

test("a reached stage reports done", () => {
  expect(buildStages(74.5, 67, 70.7).map((stage) => stage.done)).toEqual([true, true, false]);
});

describe("beerImpact", () => {
  test("converts beer to share of the weekly deficit", () => {
    expect(beerImpact(4, 620, 400)).toEqual({ kcal: 1066, deficitPct: 41, runs: 2.7, kgPerWeek: 0.2 });
    expect(beerImpact(0, 330, 400)).toMatchObject({ kcal: 0, deficitPct: 0, kgPerWeek: 0.34 });
  });
  test("goes negative once beer exceeds the deficit", () => {
    expect(beerImpact(14, 620, 400).kgPerWeek).toBeLessThan(0);
  });
});
