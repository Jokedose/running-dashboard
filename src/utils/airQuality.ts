/* ─────────────────────────────────────────────
   PM2.5 Air Quality — สวนรถไฟ (สวนวชิรเบญจทัศ, จตุจักร กรุงเทพฯ)
   ดึงข้อมูลจริงจาก Open-Meteo Air Quality API (ฟรี, ไม่ต้องใช้ API key, CORS-friendly)
   อิงเกณฑ์ค่ามาตรฐาน PM2.5 ของไทย (37.5 µg/m³) และแนวทางปลอดภัยสำหรับนักวิ่ง
   ───────────────────────────────────────────── */

export const SUAN_ROT_FAI_COORDS = {
  name: "สวนรถไฟ (จตุจักร)",
  latitude: 13.8161,
  longitude: 100.554,
} as const;

export const SUAN_ROT_FAI_PM25_URL =
  `https://air-quality-api.open-meteo.com/v1/air-quality` +
  `?latitude=${SUAN_ROT_FAI_COORDS.latitude}&longitude=${SUAN_ROT_FAI_COORDS.longitude}` +
  `&current=pm2_5,us_aqi&hourly=pm2_5&timezone=Asia%2FBangkok&forecast_days=5`;

export type Pm25Tone = "good" | "warn" | "hot";
export type Pm25Level = "safe" | "moderate" | "caution" | "high";

export type Pm25Assessment = {
  level: Pm25Level;
  tone: Pm25Tone;
  label: string;
  shortLabel: string;
  advice: string;
  canRunOutdoor: boolean;
};

export function assessPm25(pm25: number | null | undefined): Pm25Assessment {
  if (pm25 == null || !Number.isFinite(pm25)) {
    return {
      level: "moderate",
      tone: "warn",
      label: "ไม่มีข้อมูล",
      shortLabel: "-",
      advice: "โหลดค่าฝุ่นไม่ได้ — เช็กสภาพอากาศก่อนออกวิ่ง",
      canRunOutdoor: true,
    };
  }
  if (pm25 < 25) {
    return {
      level: "safe",
      tone: "good",
      label: "ไปวิ่งได้ปลอดภัย",
      shortLabel: "ปลอดภัย",
      advice: "น้อยกว่า 25 µg/m³ — วิ่งกลางแจ้งได้ตามแผนเต็มที่",
      canRunOutdoor: true,
    };
  }
  if (pm25 <= 37.5) {
    return {
      level: "moderate",
      tone: "warn",
      label: "ปานกลาง — วิ่งเบาได้",
      shortLabel: "วิ่งเบา",
      advice: "25–37.5 µg/m³ — วิ่ง Easy Z2 ได้ เลี่ยงซ้อมหนัก",
      canRunOutdoor: true,
    };
  }
  if (pm25 <= 50) {
    return {
      level: "caution",
      tone: "warn",
      label: "เริ่มกระทบ — ลดเวลา",
      shortLabel: "เริ่มสูง",
      advice: "37.6–50 µg/m³ — ลดเวลาลง 30% หรือย้ายเข้าในร่ม",
      canRunOutdoor: false,
    };
  }
  return {
    level: "high",
    tone: "hot",
    label: "ฝุ่นสูง — งดกลางแจ้ง",
    shortLabel: "งดวิ่ง",
    advice: "เกิน 50 µg/m³ — ไม่ควรวิ่งกลางแจ้ง",
    canRunOutdoor: false,
  };
}

/** ป้ายสั้นของค่าฝุ่นในรอบที่วิ่งไปแล้ว — ใช้เกณฑ์เดียวกับ assessPm25 แต่ไม่ใช่คำแนะนำให้ไปวิ่ง */
export function pm25RunLabel(pm25: number): string {
  return { safe: "ฝุ่นน้อย", moderate: "ปานกลาง", caution: "เกินมาตรฐานไทย", high: "ฝุ่นสูงมาก" }[assessPm25(pm25).level];
}

export type DailyPm25Summary = {
  date: string;
  weekdayLabel: string;
  morningAvg: number | null;
  eveningAvg: number | null;
  dayAvg: number | null;
  dayMax: number | null;
  bestPm25: number | null;
  bestWindow: "เช้าดีกว่า" | "เย็นดีกว่า" | "ใกล้เคียงกัน";
  assessment: Pm25Assessment;
};

const THAI_WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

function weekdayThai(isoDate: string): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate.slice(5);
  return THAI_WEEKDAYS[dt.getUTCDay()];
}

function avgRounded(values: number[]): number | null {
  if (!values.length) return null;
  return Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10;
}

/**
 * สรุปค่า PM2.5 รายชั่วโมงจาก Open-Meteo เป็นรายวัน
 * แยกช่วงวิ่งเช้า (05:00–08:00) และช่วงวิ่งเย็น (17:00–20:00) เพื่อให้ตัดสินใจง่ายว่าแต่ละวันเหมาะวิ่งไหม
 */
export function summarizeDailyPm25(
  hourlyTimes: string[],
  hourlyValues: Array<number | null | undefined>,
): DailyPm25Summary[] {
  const byDate = new Map<string, { all: number[]; morning: number[]; evening: number[] }>();
  const len = Math.min(hourlyTimes.length, hourlyValues.length);

  for (let i = 0; i < len; i++) {
    const t = hourlyTimes[i];
    const v = hourlyValues[i];
    if (!t || v == null || !Number.isFinite(v)) continue;
    const date = t.slice(0, 10);
    const hour = Number(t.slice(11, 13));
    const bucket = byDate.get(date) ?? { all: [], morning: [], evening: [] };
    bucket.all.push(v);
    if (hour >= 5 && hour <= 8) bucket.morning.push(v);
    if (hour >= 17 && hour <= 20) bucket.evening.push(v);
    byDate.set(date, bucket);
  }

  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, b]) => {
      const morningAvg = avgRounded(b.morning);
      const eveningAvg = avgRounded(b.evening);
      const dayAvg = avgRounded(b.all);
      const dayMax = b.all.length ? Math.round(Math.max(...b.all) * 10) / 10 : null;

      let bestWindow: DailyPm25Summary["bestWindow"] = "ใกล้เคียงกัน";
      if (morningAvg != null && eveningAvg != null) {
        if (morningAvg + 3 < eveningAvg) bestWindow = "เช้าดีกว่า";
        else if (eveningAvg + 3 < morningAvg) bestWindow = "เย็นดีกว่า";
      }

      // ประเมินความเหมาะในการวิ่งจากช่วงเวลาที่อากาศดีที่สุดของวัน (เช้าหรือเย็น)
      const candidates = [morningAvg, eveningAvg].filter((x): x is number => x != null);
      const runWindowPm25 = candidates.length ? Math.min(...candidates) : dayAvg;

      return {
        date,
        weekdayLabel: weekdayThai(date),
        morningAvg,
        eveningAvg,
        dayAvg,
        dayMax,
        bestPm25: runWindowPm25,
        bestWindow,
        assessment: assessPm25(runWindowPm25),
      };
    });
}
