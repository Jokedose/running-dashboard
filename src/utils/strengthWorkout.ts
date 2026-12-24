import { strengthFigures } from "../data/strengthFigures";
import { movesByKey, type SessionItem, type StrengthSession } from "../data/strengthMoves";

/* ─────────────────────────────────────────────
   แปลงชุดเวทเป็นลำดับขั้นสำหรับโหมดเล่นตาม + สรุปเป็นข้อความ log
   เป้าต่อเซตใช้ค่าต่ำสุดของช่วงในแผน (RIR 2-3) — ทำต่อได้ถ้ายังไหว
   ───────────────────────────────────────────── */

export type Side = "left" | "right";

export type WorkStep = {
  kind: "work";
  key: string;
  set: number;
  sets: number;
  side: Side | null;
  /** null = ไม่กำหนดจำนวน ผู้เล่นกดจบเอง */
  reps: number | null;
  hold: number | null;
  /** วินาที · null = ไม่มีเวลาจบ */
  seconds: number | null;
  finisher: boolean;
};

export type RestStep = { kind: "rest"; reason: "start" | "side" | "move" | "set" | "round"; seconds: number };
export type WorkoutStep = WorkStep | RestStep;

export const REST = { start: 10, side: 6, move: 20, set: 60, round: 60 } as const;
/** ใช้ประมาณเวลารวมของเซตที่ไม่กำหนดจำนวนครั้ง */
const OPEN_SET_SECONDS = 30;

export const maxRounds = (session: StrengthSession) => Math.max(...session.items.map((item) => item.sets));

function workSteps(item: SessionItem, set: number, sets: number, finisher: boolean): WorkStep[] {
  const figure = strengthFigures[item.key];
  const reps = item.reps?.[0] ?? null;
  const hold = item.hold?.[0] ?? null;
  const base = { kind: "work" as const, key: item.key, set, sets, reps, hold, seconds: hold ?? (reps != null ? reps * figure.tempo : null), finisher };
  if (figure.sides !== "each") return [{ ...base, side: null }];
  return [{ ...base, side: "left" }, { ...base, side: "right" }];
}

export function buildWorkout(session: StrengthSession, rounds: number): WorkoutStep[] {
  const steps: WorkoutStep[] = [];
  const add = (reason: RestStep["reason"], work: WorkStep[]) => {
    steps.push({ kind: "rest", reason: steps.length === 0 ? "start" : reason, seconds: steps.length === 0 ? REST.start : reason === "move" ? (session.moveRest ?? REST.move) : REST[reason] });
    work.forEach((step, i) => {
      if (i > 0) steps.push({ kind: "rest", reason: "side", seconds: REST.side });
      steps.push(step);
    });
  };
  const circuit = (items: SessionItem[], count: number, finisher: boolean) => {
    for (let round = 1; round <= count; round++) {
      items
        .filter((item) => round <= item.sets)
        .forEach((item, i) => add(i === 0 ? "round" : "move", workSteps(item, round, Math.min(count, item.sets), finisher)));
    }
  };

  if (session.mode === "circuit") circuit(session.items, rounds, false);
  else {
    for (const item of session.items) {
      const sets = Math.min(rounds, item.sets);
      for (let set = 1; set <= sets; set++) add("set", workSteps(item, set, sets, false));
    }
  }
  if (session.finisher) circuit(session.finisher.items, Math.max(1, rounds - 1), true);
  return steps;
}

export const workoutMinutes = (steps: WorkoutStep[]) =>
  Math.max(1, Math.round(steps.reduce((sum, step) => sum + (step.seconds ?? OPEN_SET_SECONDS), 0) / 60));

/** ทำได้กี่ครั้ง/กี่วินาทีเมื่อจบขั้นที่เวลา elapsed */
export function achieved(step: WorkStep, elapsed: number): number {
  if (step.hold != null) return Math.min(step.hold, Math.floor(elapsed + 0.001));
  const count = Math.floor(elapsed / strengthFigures[step.key].tempo + 0.001);
  return step.reps != null ? Math.min(step.reps, count) : count;
}

export type MoveResult = { key: string; name: string; finisher: boolean; values: number[]; hold: boolean; perSide: boolean; /** จำนวนที่ทำไปข้างเดียวแล้วข้ามอีกข้าง */ oneSided: number[] };

/** รวมผลรายขั้นเป็นรายท่า — ท่าทีละข้างนับข้างที่ทำได้น้อยกว่า ขั้นที่ข้าม (0) ไม่ถูกนับ */
export function workoutResults(steps: WorkoutStep[], done: Record<number, number>): MoveResult[] {
  const moves = new Map<string, MoveResult & { sets: Map<number, number[]> }>();
  steps.forEach((step, i) => {
    if (step.kind !== "work") return;
    const id = `${step.key}-${step.finisher}`;
    let move = moves.get(id);
    if (!move) {
      move = {
        key: step.key,
        name: (movesByKey.get(step.key)?.name ?? step.key).replace(/\s*\(.*\)$/, ""),
        finisher: step.finisher,
        values: [],
        oneSided: [],
        hold: step.hold != null,
        perSide: strengthFigures[step.key].sides != null,
        sets: new Map(),
      };
      moves.set(id, move);
    }
    move.sets.set(step.set, [...(move.sets.get(step.set) ?? []), done[i] ?? 0]);
  });
  return [...moves.values()]
    .map(({ sets, ...move }) => ({
      ...move,
      values: [...sets.values()].map((sides) => Math.min(...sides)).filter((value) => value > 0),
      oneSided: [...sets.values()].filter((sides) => Math.min(...sides) === 0).map((sides) => Math.max(...sides)).filter((value) => value > 0),
    }))
    .filter((move) => move.values.length + move.oneSided.length > 0);
}

/** ข้อความสำหรับส่งต่อไปลง log — รูปแบบเดียวกับ templates/strength-log.md ใน running-results */
export function workoutLogText(session: StrengthSession, steps: WorkoutStep[], done: Record<number, number>): string {
  const results = workoutResults(steps, done);
  const amount = (move: MoveResult) => {
    const unit = move.hold ? "วิ" : "ครั้ง";
    const full = move.values.length ? `${move.values.join(", ")} ${unit}${move.perSide ? "/ข้าง" : ""}` : "";
    const half = move.oneSided.length ? `(ข้างเดียว ${move.oneSided.join(", ")} ${unit})` : "";
    return [full, half].filter(Boolean).join(" ");
  };
  if (!results.length) return "";
  if (session.id === "MA" || session.id === "MB") {
    const planned = new Set(steps.flatMap((step) => (step.kind === "work" ? [step.key] : [])));
    // รอบที่ครบ = ท่าที่ทำได้น้อยเซตที่สุดในชุด
    const full = results.length === planned.size ? Math.min(...results.map((move) => move.values.length)) : 0;
    const head = `- Micro-strength: ชุด ${session.id === "MA" ? "A" : "B"} ${full > 0 ? `ครบ ${full} รอบ` : "ทำบางส่วน"}`;
    return [head, ...results.map((move) => `${move.name} ${amount(move)}`)].join(" · ");
  }
  return [session.title, ...results.map((move) => `- ${move.name}${move.finisher ? " (finisher)" : ""}: ${amount(move)}`)].join("\n");
}
