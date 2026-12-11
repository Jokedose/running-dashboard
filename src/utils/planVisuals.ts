import type { DashboardData, InjuryStatus, RunLog, TrainingPlan } from "../types";
import { computeDynamicBodyTargets } from "./bodyTargets";
import { isoWeekId, isoWeekStart, shortIsoWeek } from "./calendarDates";
import { diffDays } from "./context";
import { todayIso } from "./data";
import { classifySession, painLevel } from "./session";

/* ─────────────────────────────────────────────
   Phase 3: "You Are Here" visual data helpers
   คำนวณข้อมูลจาก DashboardData โดยไม่แก้ schema
   ───────────────────────────────────────────── */

export type GateStepId = "injury" | "consistency" | "long-60" | "long-16k" | "race-21k";
export type GateStepStatus = "done" | "active" | "blocked" | "locked";

export type GateStep = {
  id: GateStepId;
  title: string;
  status: GateStepStatus;
  badge: string;
  detail: string;
};

export type PlanTrajectoryPoint = {
  isoWeek: string;
  label: string;
  plannedLongMin: number | null;
  actualLongMin: number | null;
  isTodayWeek: boolean;
};

export type HeatmapStatus = "empty" | "good" | "warn" | "pain" | "future";

export type WeeklyHabits = {
  isoWeek: string;
  weekLabel: string;
  runsDone: number;
  runsTarget: number;
  strengthDone: number;
  strengthTarget: number;
  latestWeighInDate: string | null;
  latestWeightKg: number | null;
  daysSinceWeighIn: number | null;
  weighInOk: boolean;
};

export type HeatmapCell = {
  date: string;
  status: HeatmapStatus;
  runsCount: number;
  totalMin: number;
  tooltip: string;
};

const FALLBACK_PACE_MIN_PER_KM = 8;

function addDaysUtc(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function addIsoWeeks(isoWeek: string, deltaWeeks: number): string | null {
  const monday = isoWeekStart(isoWeek);
  if (!monday) return null;
  return isoWeekId(addDaysUtc(monday, deltaWeeks * 7));
}

function pickPrimaryOpenInjury(injuries: InjuryStatus[]): InjuryStatus | null {
  const open = injuries.filter((injury) => injury.is_open);
  if (!open.length) return null;
  return open.find((injury) => /shin|หน้าแข้ง/i.test(`${injury.injury_slug} ${injury.title ?? ""}`)) ?? open[0];
}

function consecutiveConsistentWeeks(runs: RunLog[], today: string): number {
  const todayWeek = isoWeekId(today);
  if (!todayWeek) return 0;

  const counts = new Map<string, number>();
  for (const run of runs) {
    if (!run.run_date || run.run_date > today) continue;
    const week = isoWeekId(run.run_date);
    if (!week) continue;
    counts.set(week, (counts.get(week) ?? 0) + 1);
  }

  // สัปดาห์ปัจจุบันยังไม่จบ: ถ้าถึง 3 ครั้งแล้วเริ่มนับจากสัปดาห์นี้เลย
  // ถ้ายงไม่ถึง 3 ครั้ง ให้นับจากสัปดาห์ที่จบสมบูรณ์ล่าสุดก่อนหน้าแทน เพื่อไม่ให้ streak หายกลางสัปดาห์
  const startWeek = (counts.get(todayWeek) ?? 0) >= 3 ? todayWeek : addIsoWeeks(todayWeek, -1);
  if (!startWeek) return 0;

  let streak = 0;
  let cursor: string | null = startWeek;
  while (cursor && (counts.get(cursor) ?? 0) >= 3 && streak < 104) {
    streak += 1;
    cursor = addIsoWeeks(cursor, -1);
  }
  return streak;
}

function gate2AerobicMinutes(run: DashboardData["runs"][number]): { displayMin: number; achieved: boolean } {
  const durationMin = run.duration_min ?? 0;
  const laps = run.laps;
  if (laps && laps.length >= 3) {
    const isWalkLap = (l: (typeof laps)[number]) =>
      l.elapsed_s <= 660 && (l.cadence_spm == null || l.cadence_spm < 140);
    const hasHead = isWalkLap(laps[0]);
    const hasTail = isWalkLap(laps[laps.length - 1]);
    if (hasHead || hasTail) {
      const start = hasHead ? 1 : 0;
      const end = hasTail ? laps.length - 1 : laps.length;
      const mainMin = laps.slice(start, end).reduce((sum, l) => sum + l.elapsed_s, 0) / 60;
      return { displayMin: mainMin, achieved: mainMin >= 60 };
    }
  }
  // ไม่มี structural WU/CD lap -> เทียบ >= 70 นาที (เผื่อ WU 5 + CD 5 นอกช่วง main)
  return { displayMin: durationMin, achieved: durationMin >= 70 };
}

/**
 * สร้างสถานะ 5 progression gates สู่ 21.1K
 */
export function buildGateSteps(data: DashboardData, today: string = todayIso()): GateStep[] {
  const openInjuries = data.injuries.filter((injury) => injury.is_open);
  const primaryInjury = pickPrimaryOpenInjury(data.injuries);
  const injuryDone = openInjuries.length === 0;
  const injuryBlocked = openInjuries.some((injury) => injury.status.toUpperCase() !== "HEALING");

  let injuryStatus: GateStepStatus = "done";
  let injuryBadge = "เคลียร์แล้ว";
  let injuryDetail = "ไม่มีอาการบาดเจ็บที่เปิดอยู่";

  if (!injuryDone && primaryInjury) {
    injuryStatus = injuryBlocked ? "blocked" : "active";
    const statusUpper = primaryInjury.status.toUpperCase();
    const refDate = primaryInjury.last_symptom_date ?? primaryInjury.last_updated_date;
    const days = refDate ? Math.max(0, diffDays(refDate, today)) : null;
    injuryBadge = days != null ? `${statusUpper} · ${days} วัน` : statusUpper;
    const dateLabel = primaryInjury.last_symptom_date
      ? `อาการล่าสุด ${primaryInjury.last_symptom_date}`
      : primaryInjury.last_updated_date
      ? `อัปเดต ${primaryInjury.last_updated_date}`
      : "กำลังติดตาม";
    injuryDetail = `${primaryInjury.title ?? primaryInjury.injury_slug} · ${dateLabel}`;
  }

  const streakWeeks = consecutiveConsistentWeeks(data.runs, today);
  const consistencyDone = streakWeeks >= 4;

  const runsLast60 = data.runs.filter((run) => {
    if (!run.run_date || run.duration_min == null) return false;
    const kind = classifySession(run.session_type);
    if (kind !== "easy" && kind !== "long" && kind !== "recovery") return false;
    if (run.z2_percent != null && run.z2_percent < 75) return false;
    const d = diffDays(run.run_date, today);
    return d >= 0 && d <= 60;
  });
  const evaluatedLast60 = runsLast60.map(gate2AerobicMinutes);
  const longestMin60 = evaluatedLast60.length ? Math.max(...evaluatedLast60.map((item) => item.displayMin)) : 0;
  const long60Done = evaluatedLast60.some((item) => item.achieved);

  const runsLast90 = data.runs.filter((run) => {
    if (!run.run_date || run.distance_km == null) return false;
    const d = diffDays(run.run_date, today);
    return d >= 0 && d <= 90;
  });
  const longestKm90 = runsLast90.length ? Math.max(...runsLast90.map((r) => r.distance_km as number)) : 0;
  const long16kDone = longestKm90 >= 16;

  const pastRunsWithDist = data.runs.filter((run) => run.run_date && run.run_date <= today && run.distance_km != null);
  const longestEverKm = pastRunsWithDist.length ? Math.max(...pastRunsWithDist.map((r) => r.distance_km as number)) : 0;
  const race21kDone = longestEverKm >= 21;

  const rawGates: Array<{
    id: GateStepId;
    title: string;
    achieved: boolean;
    badge: string;
    detail: string;
  }> = [
    {
      id: "injury",
      title: "เคลียร์หน้าแข้งขวา",
      achieved: injuryDone,
      badge: injuryBadge,
      detail: injuryDetail,
    },
    {
      id: "consistency",
      title: "สม่ำเสมอ 4 สัปดาห์",
      achieved: consistencyDone,
      badge: `${Math.min(streakWeeks, 4)}/4 สัปดาห์`,
      detail:
        streakWeeks > 0
          ? `วิ่ง ≥3 ครั้ง/สัปดาห์ ต่อเนื่อง ${streakWeeks} สัปดาห์ (เป้า 4)`
          : "ต้องวิ่ง ≥3 ครั้ง/สัปดาห์ ติดต่อกัน 4 สัปดาห์",
    },
    {
      id: "long-60",
      title: "วันยาว 60–70 นาที Z2",
      achieved: long60Done,
      badge:
        longestMin60 > 0
          ? long60Done
            ? `${Math.round(longestMin60)}/60 นาที`
            : `ล่าสุด ${Math.round(longestMin60)} นาที`
          : "ยังไม่มีข้อมูล",
      detail:
        longestMin60 > 0
          ? `ยาวสุดใน 60 วัน: ${Math.round(longestMin60)} นาที (เป้า 60–70 นาที)`
          : "ยังไม่มีบันทึกวิ่งใน 60 วันล่าสุด",
    },
    {
      id: "long-16k",
      title: "วันยาว 16–18 km",
      achieved: long16kDone,
      badge:
        longestKm90 > 0
          ? long16kDone
            ? `${longestKm90.toFixed(1)}/16 km`
            : `ล่าสุด ${longestKm90.toFixed(1)} km`
          : "ยังไม่มีข้อมูล",
      detail:
        longestKm90 > 0
          ? `ไกลสุดใน 90 วัน: ${longestKm90.toFixed(1)} km (เป้า 16–18 km)`
          : "ยังไม่มีบันทึกวิ่งใน 90 วันล่าสุด",
    },
    {
      id: "race-21k",
      title: "พร้อมลง 21.1K",
      achieved: race21kDone,
      badge: race21kDone
        ? `${longestEverKm.toFixed(1)} km ✓`
        : longestEverKm > 0
        ? `สูงสุด ${longestEverKm.toFixed(1)} km`
        : "รอปลดล็อก",
      detail: race21kDone
        ? `ทำระยะ ${longestEverKm.toFixed(1)} km สำเร็จแล้ว`
        : "ปลดล็อกเมื่อผ่านด่านก่อนหน้าและแตะระยะ 21.1 km",
    },
  ];

  let activeAssigned = !injuryDone;

  return rawGates.map((gate, index) => {
    if (index === 0) {
      return {
        id: gate.id,
        title: gate.title,
        status: injuryStatus,
        badge: gate.badge,
        detail: gate.detail,
      };
    }

    if (gate.achieved) {
      return {
        id: gate.id,
        title: gate.title,
        status: "done",
        badge: gate.badge,
        detail: gate.detail,
      };
    }

    if (injuryStatus === "blocked") {
      return {
        id: gate.id,
        title: gate.title,
        status: "locked",
        badge: gate.badge,
        detail: gate.detail,
      };
    }

    if (!activeAssigned) {
      activeAssigned = true;
      return {
        id: gate.id,
        title: gate.title,
        status: "active",
        badge: gate.badge,
        detail: gate.detail,
      };
    }

    return {
      id: gate.id,
      title: gate.title,
      status: "locked",
      badge: gate.badge,
      detail: gate.detail,
    };
  });
}

function parseMinutesFromSegment(text: string): number | null {
  const hourMinMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:ชม\.?|ชั่วโมง|hr|hours?)\s*(?:(\d+(?:\.\d+)?)\s*(?:นาที|mins?|minutes?))?/i);
  if (hourMinMatch) {
    const hours = Number(hourMinMatch[1]);
    const mins = hourMinMatch[2] ? Number(hourMinMatch[2]) : 0;
    if (Number.isFinite(hours) && Number.isFinite(mins)) {
      return Math.round(hours * 60 + mins);
    }
  }

  const rangeMatch = text.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*(?:นาที|mins?|minutes?)/i);
  if (rangeMatch) {
    const low = Number(rangeMatch[1]);
    const high = Number(rangeMatch[2]);
    if (Number.isFinite(low) && Number.isFinite(high)) {
      return Math.round((low + high) / 2);
    }
  }

  const singleMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:นาที|mins?|minutes?)/i);
  if (singleMatch) {
    const val = Number(singleMatch[1]);
    if (Number.isFinite(val)) return Math.round(val);
  }

  return null;
}

function parseMinutesFromNotes(notes: string): number | null {
  const lines = notes.split("\n");
  const workoutLine = lines.find((line) => line.trim().startsWith("รายการซ้อม:"));
  const source = workoutLine
    ? workoutLine.split(":").slice(1).join(":")
    : lines
        .filter((line) => !/^(เกณฑ์ผ่าน|เป้าหมายหลัก)\s*:/.test(line.trim()))
        .join(" ");

  if (!source.trim()) return null;

  if (source.includes("+")) {
    const parts = source.split("+").map((p) => p.trim()).filter(Boolean);
    let total = 0;
    let found = false;
    for (const part of parts) {
      const m = parseMinutesFromSegment(part);
      if (m != null && m > 0) {
        total += m;
        found = true;
      }
    }
    if (found) return total;
  }

  return parseMinutesFromSegment(source);
}

function estimatePlannedMinutes(plan: TrainingPlan): number | null {
  if (classifySession(plan.session_type ?? plan.title) === "rest") return null;

  if (plan.target_duration_min != null && plan.target_duration_min > 0) {
    return Math.round(plan.target_duration_min);
  }

  for (const field of [plan.title, plan.session_type, plan.intensity]) {
    if (!field) continue;
    const parsed = parseMinutesFromSegment(field);
    if (parsed != null && parsed > 0) return parsed;
  }

  if (plan.notes) {
    const parsedNotes = parseMinutesFromNotes(plan.notes);
    if (parsedNotes != null && parsedNotes > 0) return parsedNotes;
  }

  if (plan.target_distance_km != null && plan.target_distance_km > 0) {
    const paceMinPerKm =
      plan.target_pace_sec_per_km != null && plan.target_pace_sec_per_km > 0
        ? plan.target_pace_sec_per_km / 60
        : FALLBACK_PACE_MIN_PER_KM;
    return Math.round(plan.target_distance_km * paceMinPerKm);
  }

  return null;
}

function planIsoWeek(plan: TrainingPlan): string | null {
  const fromDate = plan.plan_date ? isoWeekId(plan.plan_date) : null;
  if (fromDate) return fromDate;
  if (plan.week_id && /^\d{4}-W\d{2}$/.test(plan.week_id)) return plan.week_id;
  return null;
}

/**
 * สร้างซีรีส์รายสัปดาห์เทียบแผน (plannedLongMin) กับผลจริง (actualLongMin)
 * รอบกรอบ -8 ถึง +8 สัปดาห์จากวันนี้ (หรือครอบคลุมช่วงที่มีข้อมูล)
 */
export function buildPlanTrajectory(data: DashboardData, today: string = todayIso()): PlanTrajectoryPoint[] {
  const todayWeek = isoWeekId(today) ?? isoWeekId(todayIso())!;
  const plannedByWeek = new Map<string, number>();
  const actualByWeek = new Map<string, number>();
  const dataWeeks = new Set<string>();

  for (const item of data.plan) {
    const week = planIsoWeek(item);
    if (!week) continue;
    const mins = estimatePlannedMinutes(item);
    if (mins == null) continue;
    dataWeeks.add(week);
    const prev = plannedByWeek.get(week);
    if (prev == null || mins > prev) plannedByWeek.set(week, mins);
  }

  for (const run of data.runs) {
    if (!run.run_date || run.duration_min == null || run.duration_min <= 0) continue;
    const week = isoWeekId(run.run_date);
    if (!week) continue;
    dataWeeks.add(week);
    const val = Number(run.duration_min.toFixed(1));
    const prev = actualByWeek.get(week);
    if (prev == null || val > prev) actualByWeek.set(week, val);
  }

  if (!dataWeeks.size) return [];

  const windowMin = addIsoWeeks(todayWeek, -8) ?? todayWeek;
  const windowMax = addIsoWeeks(todayWeek, 8) ?? todayWeek;
  const allSorted = [...dataWeeks].sort();
  const inWindow = allSorted.filter((w) => w >= windowMin && w <= windowMax);

  let startWeek: string;
  let endWeek: string;

  if (inWindow.length > 0) {
    startWeek = inWindow[0] < todayWeek ? inWindow[0] : todayWeek;
    endWeek = inWindow[inWindow.length - 1] > todayWeek ? inWindow[inWindow.length - 1] : todayWeek;
  } else {
    startWeek = allSorted[0];
    endWeek = allSorted[allSorted.length - 1];
  }

  const points: PlanTrajectoryPoint[] = [];
  let cursor: string | null = startWeek;
  while (cursor && cursor <= endWeek && points.length < 52) {
    points.push({
      isoWeek: cursor,
      label: shortIsoWeek(cursor),
      plannedLongMin: plannedByWeek.get(cursor) ?? null,
      actualLongMin: actualByWeek.get(cursor) ?? null,
      isTodayWeek: cursor === todayWeek,
    });
    cursor = addIsoWeeks(cursor, 1);
  }

  return points;
}

const STATUS_TOOLTIP: Record<HeatmapStatus, string> = {
  good: "คุมดี",
  warn: "หลุดโซน",
  pain: "มีอาการ",
  empty: "พัก / ไม่มีบันทึกวิ่ง",
  future: "ยังไม่ถึง",
};

/**
 * สร้างเมทริกซ์ 12 สัปดาห์ × 7 วัน (จันทร์–อาทิตย์) จบที่วันอาทิตย์ของสัปดาห์วันนี้
 */
export function buildConsistencyHeatmap(
  runs: RunLog[],
  today: string = todayIso(),
  weeks = 12,
): HeatmapCell[][] {
  const safeWeeks = Math.max(1, Math.floor(weeks));
  const todayWeek = isoWeekId(today) ?? isoWeekId(todayIso())!;
  const endMonday = isoWeekStart(todayWeek)!;
  const startMonday = addDaysUtc(endMonday, -(safeWeeks - 1) * 7);

  const runsByDate = new Map<string, RunLog[]>();
  for (const run of runs) {
    if (!run.run_date) continue;
    const arr = runsByDate.get(run.run_date) ?? [];
    arr.push(run);
    runsByDate.set(run.run_date, arr);
  }

  const matrix: HeatmapCell[][] = [];
  for (let w = 0; w < safeWeeks; w++) {
    const col: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDaysUtc(startMonday, w * 7 + d);
      const dayRuns = runsByDate.get(date) ?? [];
      const runsCount = dayRuns.length;
      const totalMin = Math.round(dayRuns.reduce((sum, r) => sum + (r.duration_min ?? 0), 0));
      const totalKm = dayRuns.reduce((sum, r) => sum + (r.distance_km ?? 0), 0);

      let status: HeatmapStatus;
      if (date > today) {
        status = "future";
      } else if (runsCount === 0) {
        status = "empty";
      } else if (dayRuns.some((r) => painLevel(r.pain) !== "none")) {
        status = "pain";
      } else if (
        dayRuns.some(
          (r) =>
            (r.z4_percent ?? 0) + (r.z5_percent ?? 0) >= 25 ||
            (r.z2_percent != null && r.z2_percent < 70),
        )
      ) {
        status = "warn";
      } else {
        status = "good";
      }

      const tooltip =
        status === "future" || status === "empty"
          ? `${date} · ${STATUS_TOOLTIP[status]}`
          : `${date} · ${runsCount} ครั้ง${totalKm > 0 ? ` · ${totalKm.toFixed(1)} km` : ""}${totalMin > 0 ? ` · ${totalMin} นาที` : ""} · ${STATUS_TOOLTIP[status]}`;

      col.push({
        date,
        status,
        runsCount,
        totalMin,
        tooltip,
      });
    }
    matrix.push(col);
  }

  return matrix;
}

const DEFAULT_WEEKLY_RUNS_TARGET = 3;
const DEFAULT_WEEKLY_STRENGTH_TARGET = 2;

/**
 * สรุป 3 นิสัยหลักประจำสัปดาห์ ISO ปัจจุบัน (จันทร์–อาทิตย์):
 * วิ่ง (เป้า 3), เวท (เป้า 2), และความสดใหม่ของการชั่งน้ำหนัก (≤ 7 วัน)
 */
export function buildWeeklyHabits(
  data: DashboardData,
  today: string = todayIso(),
  targets?: { runs?: number; strength?: number },
): WeeklyHabits {
  const currentWeek = isoWeekId(today) ?? isoWeekId(todayIso())!;
  const runsTarget = targets?.runs ?? DEFAULT_WEEKLY_RUNS_TARGET;
  const strengthTarget = targets?.strength ?? DEFAULT_WEEKLY_STRENGTH_TARGET;

  const runsDone = data.runs.filter(
    (run) => Boolean(run.run_date) && run.run_date <= today && isoWeekId(run.run_date) === currentWeek,
  ).length;

  const strengthDone = data.strengthPlan.filter(
    (item) => Boolean(item.plan_date) && isoWeekId(item.plan_date) === currentWeek && item.status === "done",
  ).length;

  const bodyTargets = computeDynamicBodyTargets(data.body, data.profile, today);

  return {
    isoWeek: currentWeek,
    weekLabel: shortIsoWeek(currentWeek),
    runsDone,
    runsTarget,
    strengthDone,
    strengthTarget,
    latestWeighInDate: bodyTargets.measuredDate,
    latestWeightKg: bodyTargets.measuredDate != null ? bodyTargets.weightKg : null,
    daysSinceWeighIn: bodyTargets.daysSinceWeighIn,
    weighInOk: !bodyTargets.weighInStale,
  };
}
