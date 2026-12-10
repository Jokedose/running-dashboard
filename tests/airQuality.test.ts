import { describe, expect, test } from "bun:test";
import { assessPm25, summarizeDailyPm25 } from "../src/utils/airQuality";

describe("assessPm25", () => {
  test("แบ่งเกณฑ์ PM2.5 สำหรับการวิ่งกลางแจ้งถูกต้อง", () => {
    expect(assessPm25(18)).toMatchObject({ tone: "good", shortLabel: "วิ่งได้", canRunOutdoor: true });
    expect(assessPm25(32)).toMatchObject({ tone: "warn", shortLabel: "วิ่งเบา", canRunOutdoor: true });
    expect(assessPm25(45)).toMatchObject({ tone: "warn", shortLabel: "ลดเวลา", canRunOutdoor: false });
    expect(assessPm25(62)).toMatchObject({ tone: "hot", shortLabel: "งดกลางแจ้ง", canRunOutdoor: false });
    expect(assessPm25(null)).toMatchObject({ tone: "warn", shortLabel: "-" });
  });
});

describe("summarizeDailyPm25", () => {
  test("สรุปค่าเฉลี่ยช่วงเช้า (05-08 น.) และเย็น (17-20 น.) พร้อมเลือกช่วงที่ดีกว่า", () => {
    const times = [
      "2026-12-10T06:00",
      "2026-12-10T07:00",
      "2026-12-10T18:00",
      "2026-12-10T19:00",
      "2026-12-11T06:00",
      "2026-12-11T18:00",
    ];
    const values = [20, 24, 42, 46, 58, 54];

    const days = summarizeDailyPm25(times, values);
    expect(days).toHaveLength(2);

    expect(days[0]).toMatchObject({
      date: "2026-12-10",
      morningAvg: 22,
      eveningAvg: 44,
      dayMax: 46,
      bestWindow: "เช้าดีกว่า",
    });
    expect(days[0].assessment.shortLabel).toBe("วิ่งได้");

    expect(days[1]).toMatchObject({
      date: "2026-12-11",
      morningAvg: 58,
      eveningAvg: 54,
      bestWindow: "เย็นดีกว่า",
    });
    expect(days[1].assessment.shortLabel).toBe("งดกลางแจ้ง");
  });
});
