import { describe, expect, test } from "bun:test";
import { blockWeek, strengthAdherenceCheck, strengthPlanToday, strengthSummary, strengthWeekBuckets } from "../src/utils/strength";
import type { StrengthPlan } from "../src/types";

const plan = (plan_date: string, status: StrengthPlan["status"], session_type = "kb-full"): StrengthPlan =>
  ({
    id: `${plan_date}-${status}`,
    plan_date,
    session_type,
    planned_moves: null,
    status,
    actual_moves: null,
    notes: null,
    created_at: null,
  }) as StrengthPlan;

// 2026-08-19 = พุธ ของ 2026-W34 (จันทร์ 17 → อาทิตย์ 23)
const TODAY = "2026-08-19";

describe("strengthWeekBuckets", () => {
  test("นับ planned/done/skipped ต่อ ISO week และคงสัปดาห์ว่างไว้เป็นแท่งศูนย์", () => {
    const buckets = strengthWeekBuckets(
      [plan("2026-08-17", "done"), plan("2026-08-18", "skipped"), plan("2026-08-20", "planned"), plan("2026-08-11", "done")],
      TODAY,
      3,
    );
    expect(buckets.map((b) => b.isoWeek)).toEqual(["2026-W32", "2026-W33", "2026-W34"]);
    expect(buckets[0]).toMatchObject({ planned: 0, done: 0, skipped: 0 });
    expect(buckets[1]).toMatchObject({ planned: 1, done: 1 });
    expect(buckets[2]).toMatchObject({ planned: 3, done: 1, skipped: 1 });
  });

  test("แผนที่อยู่นอกช่วงย้อนหลังไม่ถูกนับ", () => {
    const buckets = strengthWeekBuckets([plan("2026-06-01", "done")], TODAY, 4);
    expect(buckets.every((b) => b.planned === 0)).toBe(true);
  });
});

describe("strengthSummary", () => {
  test("นับสัปดาห์นี้จากวันจันทร์ถึงอาทิตย์ ไม่ใช่ 7 วันย้อนหลัง", () => {
    const summary = strengthSummary(
      [plan("2026-08-16", "done"), plan("2026-08-17", "done"), plan("2026-08-21", "planned")],
      TODAY,
    );
    expect(summary.weekPlanned).toBe(2); // 16 ส.ค. เป็นอาทิตย์ของสัปดาห์ก่อน
    expect(summary.weekDone).toBe(1);
  });

  test("เซสชันสะสมเดือนนี้นับเฉพาะที่ทำจริง", () => {
    const summary = strengthSummary(
      [plan("2026-08-03", "done"), plan("2026-08-05", "skipped"), plan("2026-07-30", "done")],
      TODAY,
    );
    expect(summary.monthDone).toBe(1);
  });

  test("วันถัดไปที่วางแผนไว้คือรายการแรกที่ยังไม่ทำและไม่ข้าม", () => {
    const summary = strengthSummary(
      [plan("2026-08-19", "done"), plan("2026-08-20", "skipped"), plan("2026-08-21", "planned"), plan("2026-08-25", "planned")],
      TODAY,
    );
    expect(summary.nextSession?.plan_date).toBe("2026-08-21");
  });

  test("ไม่มีแผนข้างหน้าเลย ให้เป็น null แทนการเดา", () => {
    expect(strengthSummary([plan("2026-08-10", "done")], TODAY).nextSession).toBeNull();
  });
});

describe("แผนที่ต้องเล่นวันนี้", () => {
  test("วันนี้มีแผนที่ยังไม่ได้เล่น -> คืนแถวนั้น", () => {
    expect(strengthPlanToday([plan("2026-08-21", "planned"), plan(TODAY, "planned", "Session C")], TODAY)?.session_type).toBe("Session C");
  });

  test("วันนี้ไม่มีแผน ไม่เอารอบถัดไปมาแทน", () => {
    expect(strengthPlanToday([plan("2026-08-18", "planned"), plan("2026-08-20", "planned")], TODAY)).toBeNull();
  });

  test("เล่นแล้ว ข้าม หรือเลื่อนไปวันอื่น ไม่ต้อง highlight", () => {
    expect(strengthPlanToday([plan(TODAY, "done")], TODAY)).toBeNull();
    expect(strengthPlanToday([plan(TODAY, "skipped")], TODAY)).toBeNull();
    expect(strengthPlanToday([plan(TODAY, "planned", "เลื่อน — Session C")], TODAY)).toBeNull();
  });

  test("สัปดาห์ของบล็อกตัดที่วันจันทร์ และนอกบล็อกเป็น null", () => {
    const week = (date: string) => blockWeek(date, "2026-12-29", "2027-02-21");
    expect(week("2026-12-28")).toBeNull();
    expect(week("2026-12-29")).toBe(1);
    expect(week("2027-01-03")).toBe(1);
    expect(week("2027-01-04")).toBe(2);
    expect(week("2027-02-21")).toBe(8);
    expect(week("2027-02-22")).toBeNull();
  });
});

describe("streak สัปดาห์ที่ทำครบ", () => {
  test("นับต่อเนื่องย้อนหลังจนกว่าจะเจอสัปดาห์ที่ทำไม่ครบ", () => {
    const plans = [
      plan("2026-08-11", "done"), // W33 ครบ
      plan("2026-08-04", "done"), // W32 ครบ
      plan("2026-07-28", "done"), // W31 ไม่ครบ
      plan("2026-07-29", "skipped"),
      plan("2026-07-21", "done"), // W30 ครบ แต่ถูกตัดไปแล้ว
    ];
    expect(strengthSummary(plans, TODAY).streakWeeks).toBe(2);
  });

  test("สัปดาห์ปัจจุบันที่ยังทำไม่ครบไม่ตัด streak เพราะมันยังไม่จบ", () => {
    const plans = [plan("2026-08-19", "planned"), plan("2026-08-11", "done"), plan("2026-08-04", "done")];
    expect(strengthSummary(plans, TODAY).streakWeeks).toBe(2);
  });

  test("สัปดาห์ปัจจุบันที่ทำครบแล้วนับเข้า streak ทันที", () => {
    const plans = [plan("2026-08-18", "done"), plan("2026-08-11", "done")];
    expect(strengthSummary(plans, TODAY).streakWeeks).toBe(2);
  });

  test("สัปดาห์ที่ไม่มีแผนเลยข้ามไป ไม่นับและไม่ตัด", () => {
    const plans = [plan("2026-08-11", "done"), plan("2026-07-28", "done")]; // W33 กับ W31, W32 ว่าง
    expect(strengthSummary(plans, TODAY).streakWeeks).toBe(2);
  });

  test("ไม่มีแผนเลย streak = 0", () => {
    expect(strengthSummary([], TODAY).streakWeeks).toBe(0);
  });
});

describe("strengthAdherenceCheck", () => {
  test("ความสม่ำเสมอต่ำกว่า 25% ต่อเนื่อง 4 สัปดาห์ที่มีแผน -> แนะนำลดขนาดแผน", () => {
    const buckets = [
      { isoWeek: "2026-W47", label: "W47", planned: 3, done: 0, skipped: 3 },
      { isoWeek: "2026-W48", label: "W48", planned: 3, done: 0, skipped: 3 },
      { isoWeek: "2026-W49", label: "W49", planned: 3, done: 1, skipped: 2 },
      { isoWeek: "2026-W50", label: "W50", planned: 3, done: 0, skipped: 3 },
    ];
    const check = strengthAdherenceCheck(buckets);
    expect(check.needsDownsize).toBe(true);
    expect(check.adherencePct).toBe(8);
    expect(check.weeksChecked).toBe(4);
  });

  test("สัปดาห์ที่มีแผนยังไม่ครบ 4 สัปดาห์ ยังไม่ด่วนสรุปให้ลดแผน", () => {
    const buckets = [
      { isoWeek: "2026-W48", label: "W48", planned: 0, done: 0, skipped: 0 },
      { isoWeek: "2026-W49", label: "W49", planned: 3, done: 0, skipped: 3 },
      { isoWeek: "2026-W50", label: "W50", planned: 3, done: 0, skipped: 3 },
    ];
    const check = strengthAdherenceCheck(buckets);
    expect(check.needsDownsize).toBe(false);
    expect(check.weeksChecked).toBe(2);
  });

  test("ทำได้ ≥ 25% ไม่ต้องขึ้นคำแนะนำลดขนาดแผน", () => {
    const buckets = [
      { isoWeek: "2026-W47", label: "W47", planned: 3, done: 1, skipped: 2 },
      { isoWeek: "2026-W48", label: "W48", planned: 3, done: 1, skipped: 2 },
      { isoWeek: "2026-W49", label: "W49", planned: 3, done: 1, skipped: 2 },
      { isoWeek: "2026-W50", label: "W50", planned: 3, done: 1, skipped: 2 },
    ];
    expect(strengthAdherenceCheck(buckets).needsDownsize).toBe(false);
  });
});
