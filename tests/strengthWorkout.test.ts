import { describe, expect, test } from "bun:test";
import { strengthFigures } from "../src/data/strengthFigures";
import { movesByKey, roundsFromText, sessionIdFromText, sessionsById, strengthMoves, strengthSessions } from "../src/data/strengthMoves";
import { BONES, jointsOf, poseAt, solveJoint, type Pt } from "../src/utils/strengthFigure";
import { achieved, buildWorkout, workoutLogText, workoutMinutes, type WorkStep } from "../src/utils/strengthWorkout";

const length = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const session = (id: "MA" | "MB" | "C" | "D" | "E") => sessionsById.get(id)!;
const allDone = (steps: ReturnType<typeof buildWorkout>) =>
  Object.fromEntries(steps.flatMap((step, i) => (step.kind === "work" ? [[i, step.reps ?? step.hold ?? 9]] : [])));

describe("ภาพสาธิตท่า", () => {
  test("ทุกท่าในคลังมีภาพ และทุกท่าในชุดมีอยู่ในคลัง", () => {
    for (const move of strengthMoves) expect(strengthFigures[move.key]).toBeDefined();
    for (const s of strengthSessions) for (const item of [...s.items, ...(s.finisher?.items ?? [])]) expect(movesByKey.has(item.key)).toBe(true);
  });

  test("ท่า KB ถือ KB ในภาพ ท่าอื่นไม่ถือ", () => {
    for (const move of strengthMoves) expect(!!strengthFigures[move.key].bell).toBe(move.key.startsWith("kb-"));
  });

  test("ข้อต่ออยู่ในกรอบภาพตลอดการเคลื่อนไหว", () => {
    for (const [key, spec] of Object.entries(strengthFigures)) {
      for (let phase = 0; phase < 1; phase += 0.05) {
        const j = jointsOf(spec, poseAt(spec, phase));
        for (const [x, y] of [j.head, ...j.arm1, ...j.arm2, ...j.leg1, ...j.leg2, ...(j.bell ? [j.bell] : [])]) {
          expect(Number.isFinite(x + y), key).toBe(true);
          expect(x > 10 && x < 190 && y > -34 && y < 128, `${key} ${phase.toFixed(2)} ${x},${y}`).toBe(true);
        }
      }
    }
  });

  test("ปลายที่ไกลเกินเอื้อมไม่ทำให้กระดูกยืด", () => {
    const { mid, end } = solveJoint([0, 0], [500, 0], BONES.thigh, BONES.shin, 1);
    expect(length([0, 0], mid)).toBeCloseTo(BONES.thigh, 3);
    expect(length(mid, end)).toBeCloseTo(BONES.shin, 3);
  });
});

describe("dose", () => {
  test("ตัวเลขที่โหมดเล่นตามใช้ตรงกับข้อความ dose ที่แสดง", () => {
    for (const s of strengthSessions) {
      for (const item of [...s.items, ...(s.finisher?.items ?? [])]) {
        const range = item.reps ?? item.hold;
        if (!range) expect(item.dose).toContain("RIR");
        else expect(item.dose).toContain(range[0] === range[1] ? `${range[0]}` : `${range[0]}-${range[1]}`);
      }
    }
  });
});

describe("อ่านชุดจากแผน", () => {
  test("รู้จัก Micro-strength และ Session", () => {
    expect(sessionIdFromText("หลัง easy · W52", "Micro-strength ชุด B")).toBe("MB");
    expect(sessionIdFromText("Session D — สัปดาห์ที่ 2")).toBe("D");
    expect(sessionIdFromText(null, "Easy run")).toBeNull();
  });

  test("จำนวนรอบจากหมายเหตุ", () => {
    expect(roundsFromText("หลัง easy · W52 **2 รอบ (~10 นาที)** · bodyweight")).toBe(2);
    expect(roundsFromText("ไม่ระบุ")).toBeNull();
  });
});

describe("buildWorkout", () => {
  const works = (id: Parameters<typeof session>[0], rounds: number) =>
    buildWorkout(session(id), rounds).filter((step): step is WorkStep => step.kind === "work");

  test("circuit วนครบทุกท่าก่อนขึ้นรอบใหม่ และท่าทีละข้างมีสองข้าง", () => {
    expect(works("MA", 2).map((s) => `${s.key}${s.set}`)).toEqual([
      "wall-tibialis-raise1", "calf-raise1", "glute-bridge1", "plank1",
      "wall-tibialis-raise2", "calf-raise2", "glute-bridge2", "plank2",
    ]);
    expect(works("MB", 1).slice(0, 2).map((s) => s.side)).toEqual(["left", "right"]);
  });

  test("straight sets ทำท่าเดียวครบเซต และไม่เกินเซตของแผน", () => {
    const c = works("C", 3);
    expect(c.slice(0, 3).map((s) => s.key)).toEqual(["push-up", "push-up", "push-up"]);
    expect(c.filter((s) => s.key === "side-plank")).toHaveLength(4); // 2 เซต × 2 ข้าง
  });

  test("Session E ต่อท้ายด้วย finisher", () => {
    expect(works("E", 3).filter((s) => s.finisher && s.key === "kb-deadlift")).toHaveLength(2);
  });

  test("เริ่มด้วยเตรียมตัว จบด้วยท่า และ Micro 2 รอบอยู่ราว 10 นาที", () => {
    for (const s of strengthSessions) {
      const steps = buildWorkout(s, s.defaultRounds);
      expect(steps[0]).toMatchObject({ kind: "rest", reason: "start" });
      expect(steps.at(-1)?.kind).toBe("work");
    }
    for (const id of ["MA", "MB"] as const) {
      const minutes = workoutMinutes(buildWorkout(session(id), 2));
      expect(minutes >= 7 && minutes <= 13).toBe(true);
    }
  });
});

describe("สรุปผล", () => {
  test("นับครั้งตามจังหวะ ไม่เกินเป้า", () => {
    const step = buildWorkout(session("MA"), 1)[1] as WorkStep;
    expect(achieved(step, 0)).toBe(0);
    expect(achieved(step, strengthFigures[step.key].tempo * 5.5)).toBe(5);
    expect(achieved(step, 9999)).toBe(12);
    expect(achieved(step, step.seconds!)).toBe(12);
  });

  test("micro ครบ 2 รอบ", () => {
    const steps = buildWorkout(session("MA"), 2);
    expect(workoutLogText(session("MA"), steps, allDone(steps))).toBe(
      "- Micro-strength: ชุด A ครบ 2 รอบ · Wall Tibialis Raise 12, 12 ครั้ง · Bodyweight Calf Raise 12, 12 ครั้ง · Glute Bridge 12, 12 ครั้ง · Plank 30, 30 วิ",
    );
  });

  test("ข้ามท่าเดียวไม่ถูกนับว่าครบรอบ", () => {
    const steps = buildWorkout(session("MA"), 1);
    const done = allDone(steps);
    done[steps.length - 1] = 0;
    const text = workoutLogText(session("MA"), steps, done);
    expect(text).toContain("ทำบางส่วน");
    expect(text).not.toContain("Plank");
  });

  test("ท่าทีละข้างใช้ข้างที่ทำได้น้อยกว่า", () => {
    const steps = buildWorkout(session("MB"), 1);
    const done = allDone(steps);
    done[steps.findIndex((s) => s.kind === "work" && s.key === "clamshell" && s.side === "right")] = 7;
    expect(workoutLogText(session("MB"), steps, done)).toContain("Clamshell / Side-lying Hip Abduction 7 ครั้ง/ข้าง");
  });

  test("ทำข้างเดียวแล้วข้ามอีกข้าง ผลต้องไม่หายและไม่นับว่าครบรอบ", () => {
    const steps = buildWorkout(session("MB"), 1);
    const done = allDone(steps);
    done[steps.findIndex((s) => s.kind === "work" && s.key === "side-plank" && s.side === "right")] = 0;
    const text = workoutLogText(session("MB"), steps, done);
    expect(text).toContain("ทำบางส่วน");
    expect(text).toContain("Side Plank (ข้างเดียว 25 วิ)");
  });

  test("Session ปกติออกเป็นบรรทัดละท่า ไม่ทำอะไรเลยได้ข้อความว่าง", () => {
    const steps = buildWorkout(session("D"), 2);
    expect(workoutLogText(session("D"), steps, allDone(steps)).split("\n")[3]).toBe("- KB Romanian Deadlift: 8, 8 ครั้ง");
    expect(workoutLogText(session("D"), steps, {})).toBe("");
  });
});

test("ชุดลดพุงพักสั้นระหว่างท่า ไม่มีท่ากระแทก และอ่านจากแผนได้", () => {
  const belly = sessionsById.get("BELLY")!;
  const steps = buildWorkout(belly, 2);
  expect(steps.filter((s) => s.kind === "rest" && s.reason === "move").every((s) => s.seconds === 8)).toBe(true);
  expect(steps.filter((s) => s.kind === "work")).toHaveLength(12);
  expect(belly.items.every((item) => movesByKey.get(item.key)!.shinSafe)).toBe(true);
  expect(sessionIdFromText("ชุดลดพุง 2 รอบ")).toBe("BELLY");
});
