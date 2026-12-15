// 21.1K run/walk strategy maths (features roadmap 2026-12-14, F5 reduced scope).
// Pure functions only: the pace is whatever the runner types in — there is no
// fitness-trend projection here on purpose (see the roadmap, item 0.4: the EF
// trend still includes walk breaks, so a projected race month would look
// precise while being wrong).

export const HALF_KM = 21.0975;

export type HalfStrategyKind = "continuous" | "rw91" | "rw41" | "hr";

export const HALF_STRATEGIES: { kind: HalfStrategyKind; label: string; desc: string }[] = [
  { kind: "continuous", label: "วิ่งต่อเนื่อง", desc: "ไม่มีช่วงเดินตามแผน — ต้องคุม HR ได้ทั้ง 21 km" },
  { kind: "rw91", label: "Run/Walk 9:1", desc: "วิ่ง 9 นาที เดิน 1 นาที — แผนสำรองเดิมของวันแข่ง" },
  { kind: "rw41", label: "Run/Walk 4:1", desc: "วิ่ง 4 นาที เดิน 1 นาที — แบบเดียวกับที่ซ้อมอยู่ (กติกาข้อ 13)" },
  { kind: "hr", label: "HR-Triggered", desc: "เดินสั้นเมื่อ HR แตะเพดาน ประมาณเดิน 45 วิ ทุกระยะที่ตั้งไว้" },
];

export type HalfInputs = {
  /** Pace while actually running, sec/km, before the heat penalty. */
  runPaceSec: number;
  /** Walking pace, sec/km. */
  walkPaceSec: number;
  /** Extra % on the running pace for heat/humidity on race day (0 = cool). */
  heatPct: number;
  /** HR-triggered: km between walk breaks. */
  hrWalkEveryKm: number;
  /** HR-triggered: length of each walk break, seconds. */
  hrWalkSec: number;
};

export type HalfProjection = {
  kind: HalfStrategyKind;
  finishSec: number;
  avgPaceSec: number;
  walkSec: number;
};

const RUN_WALK_MINUTES: Record<"rw91" | "rw41", [number, number]> = {
  rw91: [9, 1],
  rw41: [4, 1],
};

function assertPositive(value: number, name: string) {
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive number`);
}

export function projectHalf(kind: HalfStrategyKind, input: HalfInputs, distanceKm = HALF_KM): HalfProjection {
  assertPositive(input.runPaceSec, "runPaceSec");
  assertPositive(input.walkPaceSec, "walkPaceSec");
  const runPace = input.runPaceSec * (1 + Math.max(0, input.heatPct) / 100);
  const walkPace = input.walkPaceSec;

  let finishSec: number;
  let walkSec = 0;
  if (kind === "continuous") {
    finishSec = distanceKm * runPace;
  } else if (kind === "rw91" || kind === "rw41") {
    // Exact for whole cycles: each (run R + walk W) minutes covers a fixed
    // distance; the leftover distance is run, then walked, in that order.
    const [runMin, walkMin] = RUN_WALK_MINUTES[kind];
    const runKm = (runMin * 60) / runPace;
    const walkKm = (walkMin * 60) / walkPace;
    const cycleKm = runKm + walkKm;
    const cycles = Math.floor(distanceKm / cycleKm);
    let rest = distanceKm - cycles * cycleKm;
    finishSec = cycles * (runMin + walkMin) * 60;
    walkSec = cycles * walkMin * 60;
    const runRest = Math.min(rest, runKm);
    finishSec += runRest * runPace;
    rest -= runRest;
    finishSec += rest * walkPace;
    walkSec += rest * walkPace;
  } else {
    assertPositive(input.hrWalkEveryKm, "hrWalkEveryKm");
    // Each break walks hrWalkSec instead of running the same ground.
    const breaks = Math.floor(distanceKm / input.hrWalkEveryKm);
    const extraPerBreak = input.hrWalkSec * (1 - runPace / walkPace);
    finishSec = distanceKm * runPace + breaks * extraPerBreak;
    walkSec = breaks * input.hrWalkSec;
  }
  return { kind, finishSec, avgPaceSec: finishSec / distanceKm, walkSec };
}

export function projectAll(input: HalfInputs, distanceKm = HALF_KM): HalfProjection[] {
  return HALF_STRATEGIES.map((s) => projectHalf(s.kind, input, distanceKm));
}

/** Minutes left under the cut-off; negative = over. */
export function cutoffBufferMin(finishSec: number, cutoffMin: number): number {
  return cutoffMin - finishSec / 60;
}

export type FuelStop = { atMin: number; atKm: number; item: string };

/**
 * Drink every `everyMin` minutes; from the second stop on, alternate gel and
 * electrolyte so a gel lands roughly every 2 stops (~every 70-80 min). The
 * plan says "water/electrolyte/gel every 30-40 min" for long runs >= 75 min.
 */
export function fuelTimeline(finishSec: number, avgPaceSec: number, everyMin = 35): FuelStop[] {
  assertPositive(everyMin, "everyMin");
  const stops: FuelStop[] = [];
  const finishMin = finishSec / 60;
  for (let n = 1; n * everyMin < finishMin - 5; n += 1) {
    const atMin = n * everyMin;
    const item = n === 1 ? "น้ำ 150–200 ml" : n % 2 === 0 ? "เจล 1 ซอง + น้ำ" : "เกลือแร่ 150–200 ml";
    stops.push({ atMin, atKm: (atMin * 60) / avgPaceSec, item });
  }
  return stops;
}

/** "11:15" or "11:15/km" -> 675; null when it does not parse. */
export function parsePace(text: string): number | null {
  const match = /^\s*(\d{1,2}):([0-5]\d)\s*(?:\/km)?\s*$/.exec(text);
  if (!match) return null;
  const sec = Number(match[1]) * 60 + Number(match[2]);
  return sec > 0 ? sec : null;
}
