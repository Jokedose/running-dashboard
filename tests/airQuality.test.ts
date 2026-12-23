import { describe, expect, test } from "bun:test";
import { assessPm25, pm25RunLabel, summarizeDailyPm25 } from "../src/utils/airQuality";

describe("assessPm25", () => {
  test("แบ่งเกณฑ์ PM2.5 <25 ปลอดภัย และไล่ระดับ 4 สีถูกต้อง", () => {
    expect(assessPm25(24.9)).toMatchObject({ level: "safe", tone: "good", label: "ไปวิ่งได้ปลอดภัย", shortLabel: "ปลอดภัย", canRunOutdoor: true });
    expect(assessPm25(25)).toMatchObject({ level: "moderate", tone: "warn", shortLabel: "วิ่งเบา", canRunOutdoor: true });
    expect(assessPm25(37.6)).toMatchObject({ level: "caution", tone: "warn", shortLabel: "เริ่มสูง", canRunOutdoor: false });
    expect(assessPm25(55)).toMatchObject({ level: "high", tone: "hot", shortLabel: "งดวิ่ง", canRunOutdoor: false });
    expect(assessPm25(null)).toMatchObject({ level: "moderate", tone: "warn", shortLabel: "-" });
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
      bestPm25: 22,
      bestWindow: "เช้าดีกว่า",
    });
    expect(days[0].assessment.level).toBe("safe");

    expect(days[1]).toMatchObject({
      date: "2026-12-11",
      morningAvg: 58,
      eveningAvg: 54,
      bestPm25: 54,
      bestWindow: "เย็นดีกว่า",
    });
    expect(days[1].assessment.level).toBe("high");
  });
});

describe("pm25RunLabel", () => {
  test("ป้ายของรอบที่วิ่งไปแล้วใช้เกณฑ์เดียวกับ assessPm25", () => {
    expect(pm25RunLabel(18.1)).toBe("ฝุ่นน้อย");
    expect(pm25RunLabel(29)).toBe("ปานกลาง");
    expect(pm25RunLabel(47.7)).toBe("เกินมาตรฐานไทย");
    expect(pm25RunLabel(51.8)).toBe("ฝุ่นสูงมาก");
  });
});
