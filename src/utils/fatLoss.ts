import type { BodyComposition, DashboardData, RunLog } from "../types";
import { REST_DEFICIT_KCAL, computeDynamicBodyTargets } from "./bodyTargets";
import { addDays, isoWeekId } from "./calendarDates";
import { diffDays } from "./context";
import { average, todayIso } from "./data";
import type { PageSummary } from "./summary";

/* ─────────────────────────────────────────────
   Fat loss — เป้าลดพุงที่เดินคู่กับการวิ่ง

   น้ำหนักรายวันแกว่งตามน้ำและอาหารได้เกิน 1 kg จึงตัดสินทุกอย่างจากค่าเฉลี่ย
   ช่วง 14 วัน และใช้เฉพาะเครื่องชั่งที่บ้าน เพราะ bioimpedance ต่างเครื่อง
   ให้ค่าต่างกันจนเทียบเป็นเทรนด์เดียวไม่ได้
   ───────────────────────────────────────────── */

/** วันที่เริ่มแผน — จุดตั้งต้นของแถบความคืบหน้า ต้องตรึงไว้ ไม่งั้นความคืบหน้าจะขยับตามวันที่เปิดดู */
export const FAT_LOSS_START = "2026-12-24";
export const TARGET_WEIGHT = 63;
/** จุดกลางของเป้า 67-68 kg ใน running-results plans/2026-08-19_strength-conditioning-plan.md */
export const MID_TARGET_WEIGHT = 67.5;
export const LOSS_RATE_KG_PER_WEEK = { slow: 0.3, fast: 0.4, max: 0.5 } as const;
export const VISCERAL_LIMIT = 10;
export const VISCERAL_TARGET = 8;
export const WEEKLY_MINUTES_TARGET = 150;
export const WEEKLY_WEIGH_INS_TARGET = 3;
export const WEEKLY_DEFICIT_KCAL = REST_DEFICIT_KCAL * 7;
export const KCAL_PER_KG_FAT = 7700;
/** เบียร์ลาเกอร์ ~5% รวมแอลกอฮอล์และคาร์บ */
export const BEER_KCAL_PER_100ML = 43;

const WINDOW_DAYS = 14;
const BASELINE_DAYS = 30;
const RECENT_RUNS = 4;
const FALLBACK_RUN_KCAL = 350;

export function homeScaleRows(body: BodyComposition[]): BodyComposition[] {
  return body
    .filter((row) => Boolean(row.measured_date) && !(row.source ?? "").toLowerCase().includes("tanita"))
    .sort((a, b) => a.measured_date.localeCompare(b.measured_date));
}

export type BodyAverage = {
  weightKg: number | null;
  fatKg: number | null;
  muscleKg: number | null;
  visceral: number | null;
  count: number;
};

function averageOf(rows: BodyComposition[]): BodyAverage {
  return {
    weightKg: average(rows.map((row) => row.weight_kg)),
    fatKg: average(rows.map((row) => row.body_fat_mass_kg)),
    muscleKg: average(rows.map((row) => row.muscle_mass_kg)),
    visceral: average(rows.map((row) => row.visceral_fat_level)),
    count: rows.length,
  };
}

/** ค่าเฉลี่ย 14 วันที่จบ ณ `end` */
export function windowAverage(rows: BodyComposition[], end: string): BodyAverage {
  const from = addDays(end, -WINDOW_DAYS);
  return averageOf(rows.filter((row) => row.measured_date >= from && row.measured_date <= end));
}

export type FatLossStage = {
  key: string;
  title: string;
  targetKg: number;
  progressPct: number;
  done: boolean;
  /** null เมื่อถึงแล้ว */
  weeks: { min: number; max: number } | null;
};

export function buildStages(startKg: number, currentKg: number, baselineKg: number | null): FatLossStage[] {
  const targets = [
    ...(baselineKg != null && baselineKg < startKg && baselineKg > MID_TARGET_WEIGHT
      ? [{ key: "baseline", title: "กลับไปจุดเดิมก่อนพุงขึ้น", targetKg: Number(baselineKg.toFixed(1)) }]
      : []),
    { key: "mid", title: "ไขมันลงชัด วิ่งเบาขึ้น", targetKg: MID_TARGET_WEIGHT },
    { key: "race", title: "เป้าเดิมในโปรไฟล์", targetKg: TARGET_WEIGHT },
  ];
  return targets.map((target) => {
    const total = startKg - target.targetKg;
    const left = currentKg - target.targetKg;
    const done = left <= 0;
    const pct = done ? 100 : total <= 0 ? 0 : Math.max(0, Math.min(100, ((startKg - currentKg) / total) * 100));
    return {
      ...target,
      progressPct: Math.round(pct),
      done,
      weeks: done
        ? null
        : { min: Math.ceil(left / LOSS_RATE_KG_PER_WEEK.fast), max: Math.ceil(left / LOSS_RATE_KG_PER_WEEK.slow) },
    };
  });
}

export type GuardTone = "good" | "warn" | "hot" | "neutral";
export type Guardrail = { key: string; label: string; value: string; note: string; tone: GuardTone };

function buildGuardrails(data: DashboardData, rows: BodyComposition[], current: BodyAverage, today: string): Guardrail[] {
  const previous = windowAverage(rows, addDays(today, -(WINDOW_DAYS + 1)));
  const rate =
    current.weightKg != null && previous.weightKg != null ? (previous.weightKg - current.weightKg) / (WINDOW_DAYS / 7) : null;

  const muscle = rows.map((row) => row.muscle_mass_kg).filter((value): value is number => value != null).slice(-3);
  const muscleFalling = muscle.length === 3 && muscle[1] < muscle[0] && muscle[2] < muscle[1];

  const from = addDays(today, -2);
  const lowHrvDays = data.daily.filter(
    (day) =>
      day.log_date >= from && day.log_date <= today && (day.tags ?? []).some((tag) => tag.replace(/^#/, "") === "hrv-low"),
  ).length;

  return [
    {
      key: "rate",
      label: "ความเร็วที่ลด",
      value: rate == null ? "ข้อมูลยังไม่พอ" : `${rate >= 0 ? "ลด" : "เพิ่ม"} ${Math.abs(rate).toFixed(2)} kg/สัปดาห์`,
      note: "ไม่เกิน 0.5 kg/สัปดาห์ · เร็วกว่านี้เสี่ยงเสียกล้ามและขาฟื้นช้า",
      tone: rate == null ? "neutral" : rate > LOSS_RATE_KG_PER_WEEK.max ? "hot" : rate < 0 ? "warn" : "good",
    },
    {
      key: "muscle",
      label: "กล้ามเนื้อ",
      value: muscle.length < 3 ? "ข้อมูลยังไม่พอ" : muscleFalling ? "ลดต่อเนื่อง" : "ยังไม่ลดต่อเนื่อง",
      note: "ถ้าลด 2 ครั้งติดกัน ให้ตัดแคลอรีลงครึ่งเดียวและเช็คโปรตีน",
      tone: muscle.length < 3 ? "neutral" : muscleFalling ? "hot" : "good",
    },
    {
      key: "hrv",
      label: "HRV ต่ำใน 3 วันล่าสุด",
      value: `${lowHrvDays} วัน`,
      note: "ต่ำ 2 วันขึ้นไป กินให้พอดีกับที่ใช้ก่อน แล้วค่อยกลับมาลด",
      tone: lowHrvDays >= 2 ? "hot" : lowHrvDays === 1 ? "warn" : "good",
    },
  ];
}

export type WeekHabit = { key: string; label: string; done: number; target: number; unit: string };

function buildWeek(data: DashboardData, rows: BodyComposition[], today: string): WeekHabit[] {
  const week = isoWeekId(today);
  const inWeek = (date: string | null | undefined) => Boolean(date) && date! <= today && isoWeekId(date!) === week;
  const runs = data.runs.filter((run) => inWeek(run.run_date));
  const runMinutes = runs.reduce((sum, run) => sum + (run.duration_min ?? 0), 0);
  // energy_weekly รวมเวทและจักรยานด้วย แต่อาจ sync ช้ากว่า run log — ใช้ค่าที่มากกว่า
  const synced = data.energy.find((row) => row.iso_week === week)?.exercise_minutes ?? 0;
  return [
    { key: "weigh", label: "ชั่งตอนเช้า", done: rows.filter((row) => inWeek(row.measured_date)).length, target: WEEKLY_WEIGH_INS_TARGET, unit: "ครั้ง" },
    { key: "run", label: "วิ่ง", done: runs.length, target: 3, unit: "ครั้ง" },
    {
      key: "strength",
      label: "เวท",
      done: data.strengthPlan.filter((row) => inWeek(row.plan_date) && row.status === "done").length,
      target: 2,
      unit: "ครั้ง",
    },
    { key: "minutes", label: "ขยับรวม", done: Math.round(Math.max(runMinutes, synced)), target: WEEKLY_MINUTES_TARGET, unit: "นาที" },
  ];
}

/** kcal ต่อการวิ่งหนึ่งครั้งจากรอบล่าสุดของนาฬิกา — ไม่ใช้ค่าจากสมการเพราะสูงเกินจริง ~30% */
export function recentRunKcal(runs: RunLog[]): number {
  const recent = runs
    .filter((run) => run.kcal_source === "coros-device" && (run.kcal_net ?? 0) > 0)
    .sort((a, b) => b.run_date.localeCompare(a.run_date))
    .slice(0, RECENT_RUNS);
  return Math.round(average(recent.map((run) => run.kcal_net)) ?? FALLBACK_RUN_KCAL);
}

export type BeerImpact = {
  kcal: number;
  /** ส่วนของแคลอรีที่ตั้งใจตัดทั้งสัปดาห์ที่เบียร์กินกลับไป */
  deficitPct: number;
  runs: number;
  /** อัตราลดที่เหลือ ถ้าอย่างอื่นกินตามเป้าทั้งหมด — ติดลบ = น้ำหนักขึ้น */
  kgPerWeek: number;
};

export function beerImpact(count: number, ml: number, runKcal: number): BeerImpact {
  const kcal = Math.round((Math.max(0, count) * ml * BEER_KCAL_PER_100ML) / 100);
  return {
    kcal,
    deficitPct: Math.round((kcal / WEEKLY_DEFICIT_KCAL) * 100),
    runs: runKcal > 0 ? Number((kcal / runKcal).toFixed(1)) : 0,
    kgPerWeek: Number(((WEEKLY_DEFICIT_KCAL - kcal) / KCAL_PER_KG_FAT).toFixed(2)),
  };
}

export type FatLossModel = {
  rows: BodyComposition[];
  latest: BodyComposition | null;
  current: BodyAverage;
  baseline: BodyAverage;
  stages: FatLossStage[];
  week: WeekHabit[];
  guardrails: Guardrail[];
  runKcal: number;
  intake: { rest: number; run: number; long: number; proteinG: number | null };
  daysSinceWeighIn: number | null;
};

export function buildFatLoss(data: DashboardData, today: string = todayIso()): FatLossModel {
  const rows = homeScaleRows(data.body).filter((row) => row.measured_date <= today);
  const latest = rows.at(-1) ?? null;
  const recent = windowAverage(rows, today);
  // ไม่ได้ชั่งเกิน 14 วัน: ใช้ครั้งล่าสุดไปก่อน แล้วให้หน้าเว็บเตือนว่าเก่า
  const current = recent.count ? recent : averageOf(latest ? [latest] : []);

  const first = rows[0]?.measured_date;
  const baseline = averageOf(first ? rows.filter((row) => row.measured_date <= addDays(first, BASELINE_DAYS)) : []);

  const start = windowAverage(rows, FAT_LOSS_START);
  const startKg = start.weightKg ?? current.weightKg;
  const stages = startKg != null && current.weightKg != null ? buildStages(startKg, current.weightKg, baseline.weightKg) : [];

  const targets = computeDynamicBodyTargets(data.body, data.profile, today);
  const runKcal = recentRunKcal(data.runs);
  return {
    rows,
    latest,
    current,
    baseline,
    stages,
    week: buildWeek(data, rows, today),
    guardrails: buildGuardrails(data, rows, current, today),
    runKcal,
    intake: {
      rest: targets.targetIntakeRest,
      run: targets.targetIntakeRest + runKcal,
      long: targets.restTdee + runKcal,
      proteinG: targets.proteinTargetG,
    },
    daysSinceWeighIn: latest ? Math.max(0, diffDays(latest.measured_date, today)) : null,
  };
}

export function signedKg(value: number): string {
  if (Math.abs(value) < 0.05) return "เท่าเดิม";
  return `${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(1)} kg`;
}

export function fatLossSummary(model: FatLossModel): PageSummary {
  const { latest, current, baseline, stages, daysSinceWeighIn } = model;
  if (!latest || current.weightKg == null) {
    return {
      headline: "ยังไม่มีผลชั่งให้ตั้งต้น",
      detail: "ชั่งตอนเช้าหลังเข้าห้องน้ำหนึ่งครั้ง แล้วบันทึกที่แท็บ Profile",
      tone: "neutral",
      facts: [],
    };
  }
  const next = stages.find((stage) => !stage.done);
  const visceral = latest.visceral_fat_level;
  const stale = daysSinceWeighIn != null && daysSinceWeighIn > 7;
  const change = baseline.weightKg == null ? null : current.weightKg - baseline.weightKg;
  return {
    badge: stale ? `ชั่งล่าสุด ${daysSinceWeighIn} วันก่อน` : `ชั่งล่าสุด ${latest.measured_date}`,
    headline: next ? `เป้าถัดไป ${next.targetKg.toFixed(1)} kg · เหลือ ${(current.weightKg - next.targetKg).toFixed(1)} kg` : "ถึงเป้าทุกขั้นแล้ว",
    detail: "พุงลดจากพลังงานรวมทั้งสัปดาห์ ลดเบียร์และกินตามเป้าเป็นตัวหลัก ส่วนวิ่งกับเวทช่วยเผาและรักษากล้ามเนื้อ",
    tone: visceral != null && visceral >= VISCERAL_LIMIT ? "warn" : next ? "neutral" : "good",
    facts: [
      { label: "ไขมันช่องท้อง", value: visceral == null ? "-" : `${visceral} (เป้า ${VISCERAL_TARGET})` },
      { label: "น้ำหนักเฉลี่ย 14 วัน", value: `${current.weightKg.toFixed(1)} kg` },
      { label: "เทียบช่วงเริ่มชั่ง", value: change == null ? "-" : signedKg(change) },
      { label: "ไขมันเฉลี่ย 14 วัน", value: current.fatKg == null ? "-" : `${current.fatKg.toFixed(1)} kg` },
    ],
  };
}
