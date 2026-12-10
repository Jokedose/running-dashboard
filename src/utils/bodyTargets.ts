import type { BodyComposition, RunnerProfile } from "../types";
import { diffDays } from "./context";
import { clamp, todayIso } from "./data";

export const DEFAULT_BMR_KCAL = 1577;
export const REST_ACTIVITY_MULTIPLIER = 1.35;
export const EASY_RUN_EXTRA_KCAL = 350;
export const LONG_RUN_EXTRA_KCAL = 650;
export const REST_DEFICIT_KCAL = 375;
export const PROTEIN_G_PER_KG = 1.8;
export const WEIGH_IN_FRESH_DAYS = 7;

export const HALF_MARATHON_KM = 21.1;
export const PACE_GAIN_SEC_PER_KG = 2.5;
const MIN_PACE_GAIN_SEC = -45;
const MAX_PACE_GAIN_SEC = 60;
const MIN_SIM_PACE_SEC_PER_KM = 180;
const MAX_SIM_PACE_SEC_PER_KM = 1200;

export type DynamicBodyTargets = {
  weightKg: number | null;
  bmrKcal: number;
  restTdee: number;
  easyRunTdee: number;
  longRunTdee: number;
  targetIntakeRest: number;
  proteinTargetG: number | null;
  measuredDate: string | null;
  daysSinceWeighIn: number | null;
  weighInStale: boolean;
  usedProfileWeightFallback: boolean;
  usedDefaultBmrFallback: boolean;
};

export function latestBodyRow(body: BodyComposition[]): BodyComposition | null {
  const sorted = body
    .filter((row) => Boolean(row.measured_date))
    .sort((a, b) => b.measured_date.localeCompare(a.measured_date));
  return sorted[0] ?? null;
}

export function computeDynamicBodyTargets(
  body: BodyComposition[],
  profile: RunnerProfile | null,
  today: string = todayIso(),
): DynamicBodyTargets {
  const latest = latestBodyRow(body);

  const rowWeight = latest?.weight_kg != null && Number.isFinite(latest.weight_kg) ? latest.weight_kg : null;
  const profileWeight =
    profile?.weight_kg != null && Number.isFinite(profile.weight_kg) ? profile.weight_kg : null;
  const weightKg = rowWeight ?? profileWeight;

  const rowBmr = latest?.bmr_kcal != null && Number.isFinite(latest.bmr_kcal) ? latest.bmr_kcal : null;
  const bmrKcal = rowBmr ?? DEFAULT_BMR_KCAL;

  const restTdee = Math.round(bmrKcal * REST_ACTIVITY_MULTIPLIER);
  const easyRunTdee = restTdee + EASY_RUN_EXTRA_KCAL;
  const longRunTdee = restTdee + LONG_RUN_EXTRA_KCAL;
  const targetIntakeRest = restTdee - REST_DEFICIT_KCAL;
  const proteinTargetG = weightKg != null ? Math.round(weightKg * PROTEIN_G_PER_KG) : null;

  let daysSinceWeighIn: number | null = null;
  if (latest?.measured_date) {
    const rawDays = diffDays(latest.measured_date, today);
    if (Number.isFinite(rawDays)) {
      daysSinceWeighIn = Math.max(0, rawDays);
    }
  }

  const weighInStale = daysSinceWeighIn == null || daysSinceWeighIn > WEIGH_IN_FRESH_DAYS;

  return {
    weightKg,
    bmrKcal,
    restTdee,
    easyRunTdee,
    longRunTdee,
    targetIntakeRest,
    proteinTargetG,
    measuredDate: latest?.measured_date ?? null,
    daysSinceWeighIn,
    weighInStale,
    usedProfileWeightFallback: rowWeight == null && profileWeight != null,
    usedDefaultBmrFallback: rowBmr == null,
  };
}

export type HalfMarathonSimulationInput = {
  currentWeightKg: number;
  targetWeightKg: number;
  basePaceSecPerKm: number;
};

export type HalfMarathonSimulation = {
  base21kMin: number;
  projectedPaceSecPerKm: number;
  projected21kMin: number;
  timeSavedMin: number;
  impactReductionPct: number;
  beatsCutoff240: boolean;
  beatsCutoff210: boolean;
};

function cleanZero(value: number): number {
  return Object.is(value, -0) || value === 0 ? 0 : value;
}

export function simulateHalfMarathon(input: HalfMarathonSimulationInput): HalfMarathonSimulation {
  const safeCurrentWeight = Math.max(30, Number.isFinite(input.currentWeightKg) ? input.currentWeightKg : 70);
  const safeTargetWeight = Math.max(30, Number.isFinite(input.targetWeightKg) ? input.targetWeightKg : safeCurrentWeight);
  const safeBasePace = clamp(
    Number.isFinite(input.basePaceSecPerKm) ? input.basePaceSecPerKm : 600,
    MIN_SIM_PACE_SEC_PER_KM,
    MAX_SIM_PACE_SEC_PER_KM,
  );

  const weightLossKg = safeCurrentWeight - safeTargetWeight;
  const paceGainSec = clamp(weightLossKg * PACE_GAIN_SEC_PER_KG, MIN_PACE_GAIN_SEC, MAX_PACE_GAIN_SEC);

  const minSafePace = Math.max(MIN_SIM_PACE_SEC_PER_KM, safeBasePace * 0.65);
  const projectedPaceRaw = clamp(safeBasePace - paceGainSec, minSafePace, MAX_SIM_PACE_SEC_PER_KM);

  const base21kRaw = (safeBasePace * HALF_MARATHON_KM) / 60;
  const projected21kRaw = (projectedPaceRaw * HALF_MARATHON_KM) / 60;

  const base21kMin = cleanZero(Number(base21kRaw.toFixed(1)));
  const projectedPaceSecPerKm = cleanZero(Number(projectedPaceRaw.toFixed(1)));
  const projected21kMin = cleanZero(Number(projected21kRaw.toFixed(1)));
  const timeSavedMin = cleanZero(Number((base21kRaw - projected21kRaw).toFixed(1)));
  const impactReductionPct = cleanZero(Number((((safeCurrentWeight - safeTargetWeight) / safeCurrentWeight) * 100).toFixed(1)));

  return {
    base21kMin,
    projectedPaceSecPerKm,
    projected21kMin,
    timeSavedMin,
    impactReductionPct,
    beatsCutoff240: projected21kMin <= 240,
    beatsCutoff210: projected21kMin <= 210,
  };
}
