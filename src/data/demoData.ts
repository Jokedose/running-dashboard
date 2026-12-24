import type {
  BodyComposition,
  DailyReadiness,
  DashboardData,
  EnergyWeek,
  GearMileage,
  InjuryStatus,
  IntensityWeek,
  MonthlySummary,
  PacingSplit,
  RaceGoal,
  RaceReadiness,
  RunLap,
  RunLog,
  StrengthPlan,
  TrainingLoadDay,
  TrainingPhase,
  TrainingPlan,
  WeeklySummary,
} from "../types";
import { isoWeekId, isoWeekStart } from "../utils/calendarDates";
import { todayIso } from "../utils/data";
import { DEFAULT_CRITERIA, DEFAULT_GATE_RULES, DEFAULT_PROFILE } from "../utils/evaluate";
import { classifySession } from "../utils/session";

function shiftDate(dateStr: string, days: number): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function buildEasyLaps(count: number, paceSec: number, avgHr: number, cadence: number): RunLap[] {
  return Array.from({ length: count }, (_, idx) => ({
    i: idx + 1,
    start_s: idx * paceSec,
    elapsed_s: paceSec,
    distance_km: 1.0,
    avg_hr: avgHr + (idx >= 3 ? 2 : 0),
    max_hr: avgHr + 7 + (idx >= 3 ? 2 : 0),
    pace_s: paceSec + (idx === 0 ? 6 : idx === count - 1 ? -4 : 0),
    z1: idx === 0 ? 22 : 6,
    z2: idx === 0 ? 78 : 88,
    z3: idx === 0 ? 0 : 6,
    z4: 0,
    z5: 0,
    cadence_spm: cadence,
    kind: "steady",
  }));
}

function buildDailyReadiness(today: string): DailyReadiness[] {
  const specs: Array<{
    offset: number;
    status: string;
    rec: number;
    sleepMin: number;
    sleepScore: number;
    hrv: number;
    rhr: number;
    loadRatio: number;
    planned: string;
    shoe: string;
    recommendation: string;
    tags: string[];
  }> = [
    { offset: -13, status: "เขียว (พร้อม)", rec: 84, sleepMin: 432, sleepScore: 84, hrv: 58, rhr: 55, loadRatio: 0.92, planned: "Easy run 35 นาที", shoe: "Xtep 2000km 3.0", recommendation: "ฟื้นตัวดี นอนครบเกณฑ์ — วิ่ง easy Z2 ตามแผน", tags: ["#sleep-good", "#hrv-normal"] },
    { offset: -12, status: "เขียว (พร้อม)", rec: 82, sleepMin: 420, sleepScore: 81, hrv: 57, rhr: 55, loadRatio: 0.98, planned: "Easy run 32 นาที", shoe: "Xtep 2000km 3.0", recommendation: "คุม HR 144–150 bpm · เน้นรอบขา ≥168 spm", tags: ["#sleep-good", "#hrv-normal"] },
    { offset: -11, status: "เขียว (พร้อม)", rec: 80, sleepMin: 410, sleepScore: 79, hrv: 55, rhr: 56, loadRatio: 1.01, planned: "Rest + Mobility", shoe: "-", recommendation: "วันพัก — ยืดเหยียดน่อง/สะโพก เบาๆ", tags: ["#rest-day"] },
    { offset: -10, status: "เขียว (พร้อม)", rec: 85, sleepMin: 445, sleepScore: 86, hrv: 59, rhr: 54, loadRatio: 0.96, planned: "Session D (Core + Posterior)", shoe: "-", recommendation: "กล้ามเนื้อฟื้นตัวดี ทำ Session D แบบ shin-safe", tags: ["#sleep-good", "#shin-safe"] },
    { offset: -9, status: "เขียว (พร้อม)", rec: 83, sleepMin: 426, sleepScore: 82, hrv: 57, rhr: 55, loadRatio: 1.05, planned: "Easy run 32 นาที", shoe: "New Balance Rebel v5", recommendation: "ทดลองคู่ Rebel v5 จับความรู้สึกหน้าแข้งขวา", tags: ["#rebel-v5", "#rtr-phase0"] },
    { offset: -8, status: "เขียว (พร้อม)", rec: 79, sleepMin: 396, sleepScore: 76, hrv: 54, rhr: 56, loadRatio: 1.08, planned: "Rest / ฟื้นตัว", shoe: "-", recommendation: "เช็กอาการกดหน้าแข้งขวาตอนเช้า", tags: ["#monitor-shin"] },
    { offset: -7, status: "เขียว (พร้อม)", rec: 81, sleepMin: 414, sleepScore: 80, hrv: 56, rhr: 56, loadRatio: 1.04, planned: "Session C (Upper + Core)", shoe: "-", recommendation: "Upper body ไม่ลงน้ำหนักขา", tags: ["#upper-core"] },
    { offset: -6, status: "เขียว (พร้อม)", rec: 83, sleepMin: 428, sleepScore: 83, hrv: 58, rhr: 55, loadRatio: 1.12, planned: "Rest", shoe: "-", recommendation: "พักเตรียมซ้อมช่วงปลายสัปดาห์", tags: ["#sleep-good"] },
    { offset: -5, status: "เหลือง (คุมความหนัก)", rec: 74, sleepMin: 372, sleepScore: 72, hrv: 53, rhr: 57, loadRatio: 1.24, planned: "Easy + Strides 38 นาที", shoe: "New Balance Rebel v5", recommendation: "นอน 6.2 ชม. พอไหว — อย่าดันเกิน Z3 ท้ายรอบ", tags: ["#hrv-normal"] },
    { offset: -4, status: "เหลือง (ล้าหลังซ้อมหนัก)", rec: 67, sleepMin: 390, sleepScore: 74, hrv: 50, rhr: 58, loadRatio: 1.32, planned: "Rest / ฟื้นตัว", shoe: "-", recommendation: "เมื่อวานเข้า Z4 สูง — วันนี้พักเต็มวัน", tags: ["#load-high"] },
    { offset: -3, status: "เขียว (ฟื้นแล้ว)", rec: 78, sleepMin: 418, sleepScore: 80, hrv: 55, rhr: 56, loadRatio: 1.22, planned: "Rest + Foam roll", shoe: "-", recommendation: "HRV กลับมาใกล้ฐาน พร้อมวิ่ง Easy พรุ่งนี้", tags: ["#hrv-normal"] },
    { offset: -2, status: "เขียว (พร้อม)", rec: 82, sleepMin: 425, sleepScore: 82, hrv: 57, rhr: 55, loadRatio: 1.28, planned: "Easy run 35 นาที", shoe: "New Balance Rebel v5", recommendation: "คุม Z2 ≥85% · เช็กอาการหน้าแข้งขวาหลังวิ่ง", tags: ["#sleep-good", "#rebel-v5"] },
    { offset: -1, status: "เขียว (พร้อม)", rec: 77, sleepMin: 402, sleepScore: 77, hrv: 54, rhr: 56, loadRatio: 1.25, planned: "Rest / Session D", shoe: "-", recommendation: "หน้าแข้งขวาปลอดอาการหลังรันเมื่อวาน", tags: ["#pain-free"] },
    {
      offset: 0,
      status: "เหลือง (ระวัง — นอนน้อย)",
      rec: 66,
      sleepMin: 273, // 4 ชม. 33 นาที (~4h33)
      sleepScore: 56,
      hrv: 48,
      rhr: 58,
      loadRatio: 1.38,
      planned: "Easy run 35 นาที (คุม HR Z2)",
      shoe: "New Balance Rebel v5",
      recommendation: "นอน 4h33 น้อยกว่าเกณฑ์ 5.5 ชม. และ load ratio 1.38 — ให้วิ่ง Recovery/Easy เบาๆ คุม HR ≤150 bpm และงดซ้อมคุณภาพ",
      tags: ["#นอนน้อย", "#HRVปกติ", "#ดูแลหน้าแข้งขวา"],
    },
  ];

  return specs.map((s) => {
    const logDate = shiftDate(today, s.offset);
    return {
      id: `demo-daily-${logDate}`,
      log_date: logDate,
      readiness_status: s.status,
      recommendation: s.recommendation,
      planned_session: s.planned,
      recommended_shoe: s.shoe,
      recovery_percent: s.rec,
      sleep_score: s.sleepScore,
      sleep_minutes: s.sleepMin,
      hrv_avg_ms: s.hrv,
      resting_hr_bpm: s.rhr,
      load_ratio: s.loadRatio,
      tags: s.tags,
    };
  });
}

function buildDemoRuns(today: string): RunLog[] {
  const specs: Array<{
    offset: number;
    session_type: string;
    shoe_slug: string;
    distance_km: number;
    duration_min: number;
    pace_sec_per_km: number;
    avg_hr_bpm: number;
    hr_max_bpm: number;
    z1: number;
    z2: number;
    z3: number;
    z4: number;
    z5: number;
    sweet: number;
    drift: number;
    decoupling: number;
    trimp: number;
    kcal: number;
    cadence: number;
    power: number;
    gct: number;
    stride: number;
    temp: number;
    humidity: number;
    weather: string;
    rpe: string;
    pain: string;
    note: string;
    laps?: RunLap[] | null;
  }> = [
    {
      offset: -68, session_type: "Easy run", shoe_slug: "xtep-2000-km-3",
      distance_km: 4.6, duration_min: 35, pace_sec_per_km: 457, avg_hr_bpm: 145, hr_max_bpm: 156,
      z1: 12, z2: 83, z3: 5, z4: 0, z5: 0, sweet: 68, drift: 2.8, decoupling: 2.6,
      trimp: 36, kcal: 275, cadence: 167, power: 208, gct: 308, stride: 79,
      temp: 28, humidity: 76, weather: "ร้อนชื้นช่วงเช้า", rpe: "4/10 (สบาย)", pain: "ไม่มีอาการเจ็บ",
      note: "กลับมาเริ่มสะสมเวลาเบาๆ คุม HR ไม่ให้เกิน 150 bpm",
    },
    {
      offset: -62, session_type: "Long run", shoe_slug: "novablast-5",
      distance_km: 6.6, duration_min: 50, pace_sec_per_km: 455, avg_hr_bpm: 147, hr_max_bpm: 159,
      z1: 8, z2: 81, z3: 10, z4: 1, z5: 0, sweet: 65, drift: 3.6, decoupling: 3.5,
      trimp: 55, kcal: 395, cadence: 166, power: 214, gct: 310, stride: 80,
      temp: 29, humidity: 78, weather: "แดดออกท้ายชั่วโมง", rpe: "5/10", pain: "ไม่มีอาการเจ็บ",
      note: "วิ่งยาวแรกของบล็อกนี้ ช่วงท้าย HR ขยับตามแดด",
    },
    {
      offset: -56, session_type: "Easy run", shoe_slug: "xtep-2000-km-3",
      distance_km: 5.0, duration_min: 38, pace_sec_per_km: 456, avg_hr_bpm: 144, hr_max_bpm: 154,
      z1: 10, z2: 86, z3: 4, z4: 0, z5: 0, sweet: 72, drift: 2.2, decoupling: 2.1,
      trimp: 39, kcal: 295, cadence: 168, power: 206, gct: 306, stride: 79,
      temp: 27, humidity: 72, weather: "เมฆมาก", rpe: "4/10", pain: "ไม่มีอาการเจ็บ",
      note: "HR นิ่งมาก โฟกัสก้าวสั้นแต่ถี่",
    },
    {
      offset: -50, session_type: "Long run", shoe_slug: "novablast-5",
      distance_km: 7.4, duration_min: 55, pace_sec_per_km: 446, avg_hr_bpm: 148, hr_max_bpm: 161,
      z1: 7, z2: 79, z3: 12, z4: 2, z5: 0, sweet: 62, drift: 4.1, decoupling: 3.8,
      trimp: 62, kcal: 440, cadence: 166, power: 218, gct: 311, stride: 81,
      temp: 30, humidity: 80, weather: "ร้อนอบอ้าว", rpe: "5/10", pain: "ไม่มีอาการเจ็บ",
      note: "อากาศร้อนเลยคุมเพซช้าลงท้ายรอบ",
    },
    {
      offset: -45, session_type: "Easy run", shoe_slug: "novablast-5",
      distance_km: 5.6, duration_min: 42, pace_sec_per_km: 450, avg_hr_bpm: 146, hr_max_bpm: 157,
      z1: 9, z2: 83, z3: 8, z4: 0, z5: 0, sweet: 69, drift: 3.0, decoupling: 2.8,
      trimp: 45, kcal: 330, cadence: 167, power: 212, gct: 309, stride: 80,
      temp: 28, humidity: 74, weather: "ลมเบา", rpe: "4/10", pain: "ไม่มีอาการเจ็บ",
      note: "ซ้อมเช้า จังหวะหายใจสบาย",
    },
    {
      offset: -39, session_type: "Long run", shoe_slug: "novablast-5",
      distance_km: 8.2, duration_min: 58, pace_sec_per_km: 424, avg_hr_bpm: 150, hr_max_bpm: 164,
      z1: 5, z2: 74, z3: 18, z4: 3, z5: 0, sweet: 58, drift: 4.9, decoupling: 4.5,
      trimp: 70, kcal: 495, cadence: 165, power: 224, gct: 314, stride: 83,
      temp: 29, humidity: 75, weather: "อากาศอุ่น", rpe: "6/10", pain: "ตึงหน้าแข้งขวา 3/10 ช่วงกม.7",
      note: "ก้าวช่วงท้ายยาวไปหน่อย cadence ตกมา 165 แล้วเริ่มตึงหน้าแข้งขวา",
    },
    {
      offset: -33, session_type: "Easy run", shoe_slug: "xtep-2000-km-3",
      distance_km: 4.3, duration_min: 32, pace_sec_per_km: 447, avg_hr_bpm: 143, hr_max_bpm: 152,
      z1: 14, z2: 84, z3: 2, z4: 0, z5: 0, sweet: 71, drift: 1.9, decoupling: 1.8,
      trimp: 31, kcal: 250, cadence: 169, power: 205, gct: 302, stride: 79,
      temp: 26, humidity: 68, weather: "อากาศเย็นสบาย", rpe: "3/10", pain: "ไม่มีอาการเจ็บ",
      note: "ลดความยาวลงมาเช็กอาการ ขาขวาปกติ",
    },
    {
      offset: -27, session_type: "Easy run", shoe_slug: "novablast-5",
      distance_km: 5.9, duration_min: 44, pace_sec_per_km: 447, avg_hr_bpm: 147, hr_max_bpm: 159,
      z1: 8, z2: 82, z3: 9, z4: 1, z5: 0, sweet: 67, drift: 3.2, decoupling: 3.0,
      trimp: 48, kcal: 355, cadence: 167, power: 214, gct: 309, stride: 81,
      temp: 27, humidity: 71, weather: "เช้าลมเย็น", rpe: "4/10", pain: "ไม่มีอาการเจ็บ",
      note: "ซ้อม easy สลับคิว cadence 168–170",
    },
    {
      offset: -19, session_type: "Easy run", shoe_slug: "novablast-5",
      distance_km: 6.3, duration_min: 46, pace_sec_per_km: 438, avg_hr_bpm: 151, hr_max_bpm: 166,
      z1: 6, z2: 69, z3: 20, z4: 5, z5: 0, sweet: 55, drift: 5.6, decoupling: 5.2,
      trimp: 56, kcal: 385, cadence: 165, power: 221, gct: 315, stride: 82,
      temp: 30, humidity: 79, weather: "แดดจัด", rpe: "6/10", pain: "ตึงหน้าแข้งขวา 4/10 หลังวิ่ง",
      note: "ออกตัวเร็วในอากาศร้อน + โฟม Novablast เริ่มนิ่ม กลับมาตึงหน้าแข้งขวา จึงเปิดเคส OPEN",
    },
    {
      offset: -15, session_type: "Recovery run", shoe_slug: "xtep-2000-km-3",
      distance_km: 3.4, duration_min: 26, pace_sec_per_km: 459, avg_hr_bpm: 140, hr_max_bpm: 149,
      z1: 22, z2: 76, z3: 2, z4: 0, z5: 0, sweet: 64, drift: 1.5, decoupling: 1.4,
      trimp: 23, kcal: 195, cadence: 170, power: 198, gct: 298, stride: 77,
      temp: 26, humidity: 65, weather: "เช้าอากาศเย็น", rpe: "3/10", pain: "ไม่มีอาการเจ็บ",
      note: "RTR ทดสอบเดินสลับวิ่งเบาหลังพัก — กดไม่เจ็บ วิ่งไม่ตึง",
    },
    {
      offset: -12, session_type: "Easy run", shoe_slug: "xtep-2000-km-3",
      distance_km: 4.2, duration_min: 32, pace_sec_per_km: 457, avg_hr_bpm: 144, hr_max_bpm: 153,
      z1: 11, z2: 85, z3: 4, z4: 0, z5: 0, sweet: 73, drift: 2.1, decoupling: 2.0,
      trimp: 33, kcal: 245, cadence: 170, power: 204, gct: 296, stride: 78,
      temp: 25, humidity: 64, weather: "โปร่งสบาย", rpe: "4/10", pain: "ไม่มีอาการเจ็บ",
      note: "เช้าวันถัดไปยังปลอดอาการ เตรียมสลับมาลอง Rebel v5",
    },
    {
      offset: -9, session_type: "Easy run", shoe_slug: "new-balance-rebel-v5",
      distance_km: 4.5, duration_min: 32, pace_sec_per_km: 427, avg_hr_bpm: 147, hr_max_bpm: 156,
      z1: 8, z2: 86, z3: 6, z4: 0, z5: 0, sweet: 74, drift: 2.0, decoupling: 2.2,
      trimp: 35, kcal: 260, cadence: 171, power: 214, gct: 288, stride: 82,
      temp: 26, humidity: 66, weather: "อากาศดี", rpe: "4/10", pain: "ไม่มีอาการเจ็บ",
      note: "เปิดคู่ New Balance Rebel v5 วันแรก รอบขาลื่น 171 spm หน้าแข้งขวาเบาไม่ตึง",
    },
    {
      offset: -5, session_type: "Tempo / steady", shoe_slug: "new-balance-rebel-v5",
      distance_km: 5.8, duration_min: 38, pace_sec_per_km: 393, avg_hr_bpm: 163, hr_max_bpm: 178,
      z1: 4, z2: 36, z3: 30, z4: 25, z5: 5, sweet: 28, drift: 4.8, decoupling: 4.3,
      trimp: 66, kcal: 365, cadence: 174, power: 238, gct: 278, stride: 88,
      temp: 28, humidity: 70, weather: "แดดอ่อน", rpe: "7/10 (คุมได้)", pain: "ไม่มีอาการเจ็บ",
      note: "เผลอเร่งช่วงกลางจนเข้า Z4 สูง (Z4+Z5 30%) แต่รองเท้าตอบสนองดีและหน้าแข้งขวาไม่ตึงเลย",
      laps: [
        { i: 1, start_s: 0, elapsed_s: 440, distance_km: 1.0, avg_hr: 144, max_hr: 153, pace_s: 440, z1: 18, z2: 76, z3: 6, z4: 0, z5: 0, cadence_spm: 170, kind: "steady" },
        { i: 2, start_s: 440, elapsed_s: 395, distance_km: 1.0, avg_hr: 160, max_hr: 168, pace_s: 395, z1: 0, z2: 24, z3: 62, z4: 14, z5: 0, cadence_spm: 173, kind: "steady" },
        { i: 3, start_s: 835, elapsed_s: 372, distance_km: 1.0, avg_hr: 171, max_hr: 176, pace_s: 372, z1: 0, z2: 0, z3: 24, z4: 66, z5: 10, cadence_spm: 176, kind: "work" },
        { i: 4, start_s: 1207, elapsed_s: 370, distance_km: 1.0, avg_hr: 173, max_hr: 178, pace_s: 370, z1: 0, z2: 0, z3: 18, z4: 64, z5: 18, cadence_spm: 177, kind: "work" },
        { i: 5, start_s: 1577, elapsed_s: 388, distance_km: 1.0, avg_hr: 165, max_hr: 171, pace_s: 388, z1: 0, z2: 18, z3: 54, z4: 28, z5: 0, cadence_spm: 174, kind: "steady" },
      ],
    },
    {
      offset: -2, session_type: "Easy run", shoe_slug: "new-balance-rebel-v5",
      distance_km: 5.0, duration_min: 35, pace_sec_per_km: 420, avg_hr_bpm: 146, hr_max_bpm: 154,
      z1: 9, z2: 87, z3: 4, z4: 0, z5: 0, sweet: 76, drift: 1.7, decoupling: 1.8,
      trimp: 38, kcal: 285, cadence: 172, power: 216, gct: 285, stride: 83,
      temp: 25, humidity: 65, weather: "เย็นสบาย", rpe: "4/10 (สบาย)", pain: "ไม่มีอาการเจ็บ",
      note: "คุม Z2 ได้ 87% เพซ 7:00/km นิ่งตลอด 5 กม. ไม่มีอาการหน้าแข้งขวา",
      laps: buildEasyLaps(5, 420, 145, 172),
    },
  ];

  return specs.map((s) => {
    const runDate = shiftDate(today, s.offset);
    return {
      id: `demo-run-${runDate}`,
      run_date: runDate,
      session_type: s.session_type,
      laps: s.laps ?? null,
      distance_km: s.distance_km,
      duration_min: s.duration_min,
      pace_sec_per_km: s.pace_sec_per_km,
      avg_hr_bpm: s.avg_hr_bpm,
      hr_max_bpm: s.hr_max_bpm,
      z1_percent: s.z1,
      z2_percent: s.z2,
      z3_percent: s.z3,
      z4_percent: s.z4,
      z5_percent: s.z5,
      sweet_spot_percent: s.sweet,
      drift_bpm: s.drift,
      decoupling_percent: s.decoupling,
      decoupling_pahr_percent: Number((s.decoupling * 0.9).toFixed(1)),
      trimp: s.trimp,
      kcal_net: s.kcal,
      kcal_source: "coros-device",
      pipeline_version: "2.1.0",
      cadence_spm: s.cadence,
      power_w: s.power,
      gct_ms: s.gct,
      stride_cm: s.stride,
      temperature_c: s.temp,
      humidity_percent: s.humidity,
      weather: s.weather,
      feels_like_c: s.temp + 3,
      wind_kmh: 8,
      pm25_ugm3: 18 + (s.humidity % 5) * 6,
      shoe_slug: s.shoe_slug,
      rpe: s.rpe,
      pain: s.pain,
      note: s.note,
    };
  });
}

function buildDemoInjuries(today: string): InjuryStatus[] {
  return [
    {
      injury_slug: "right-shin",
      title: "หน้าแข้งขวา (Medial Tibial Stress)",
      status: "OPEN",
      is_open: true,
      last_symptom_date: shiftDate(today, -19),
      last_updated_date: shiftDate(today, -2),
      trend: "ดีขึ้นต่อเนื่อง — วิ่ง 5 ครั้งล่าสุด (รวม Rebel v5 3 ครั้ง) ปลอดอาการเจ็บระหว่างวิ่งและเช้าวันถัดไป",
      care: "นวดคลาย soleus/tibialis เบาๆ · งดท่ากระโดดและ squat ลงน้ำหนัก · เน้น Session D (glute/hip stability)",
      current_rule:
        "Return-to-Run Phase 0: วิ่ง Easy/Recovery 30–40 นาที คุม HR Z2 · เพิ่มเวลารวม ≤10–15% เมื่อปลอดอาการ 24 ชม. · หยุดทันทีถ้าเจ็บ >3/10 หรือไม่ลดใน 5 นาที",
      tags: ["shin-splints", "right-leg", "return-to-run"],
      source_path: "injuries/right-shin.md",
      updated_at: `${shiftDate(today, -2)}T09:00:00Z`,
    },
  ];
}

function buildDemoPhases(today: string): TrainingPhase[] {
  return [
    {
      id: "demo-phase-0",
      phase_name: "Phase 0: RTR & ปลดล็อกขา",
      start_date: shiftDate(today, -21),
      end_date: shiftDate(today, 7),
      sort_order: 1,
    },
    {
      id: "demo-phase-1",
      phase_name: "Phase 1: 10K Base",
      start_date: shiftDate(today, 8),
      end_date: shiftDate(today, 35),
      sort_order: 2,
    },
    {
      id: "demo-phase-2",
      phase_name: "Phase 2: Half Build",
      start_date: shiftDate(today, 36),
      end_date: shiftDate(today, 195),
      sort_order: 3,
    },
    {
      id: "demo-phase-3",
      phase_name: "Phase 3: Taper & 21.1K",
      start_date: shiftDate(today, 196),
      end_date: shiftDate(today, 210),
      sort_order: 4,
    },
  ];
}

function buildDemoPlan(today: string, race10kDate: string): TrainingPlan[] {
  const thisWeek = isoWeekId(today) ?? "2026-W50";
  const thisMonday = isoWeekStart(thisWeek) ?? today;

  // 11 สัปดาห์ (-4 ถึง +6): ไต่เวลาวันยาว 30 -> 35 -> 40 -> 45 -> 55 นาที
  const longProgressionMin = [30, 32, 35, 38, 40, 42, 45, 48, 50, 52, 55];
  const plans: TrainingPlan[] = [];
  const usedDates = new Set<string>();

  for (let idx = 0; idx < longProgressionMin.length; idx++) {
    const weekOffset = idx - 4; // -4..+6
    const weekMon = shiftDate(thisMonday, weekOffset * 7);
    const weekId = isoWeekId(weekMon) ?? thisWeek;
    const longMin = longProgressionMin[idx];
    const longKm = Number((longMin / 7.2).toFixed(1));
    const easyMin = Math.max(25, Math.min(40, longMin - 8));
    const easyKm = Number((easyMin / 7.2).toFixed(1));

    const tueDate = shiftDate(weekMon, 1);
    const thuDate = shiftDate(weekMon, 3);
    const satDate = shiftDate(weekMon, 5);

    const statusFor = (date: string, skipOnFlare = false): TrainingPlan["status"] => {
      if (date >= today) return "planned";
      if (skipOnFlare) return "skipped";
      return "done";
    };

    const isFlareWeek = weekOffset === -3;
    const isQualityPhase = weekOffset >= 2;
    const midSessionType = isQualityPhase ? "Tempo / steady" : "Easy run";
    const midTitle = isQualityPhase ? `Steady ${easyMin} นาที` : `Easy ${easyMin} นาที`;

    const entries: Array<{
      date: string;
      title: string;
      session_type: string;
      km: number;
      min: number;
      pace: number;
      shoe: string;
      priority: TrainingPlan["priority"];
      status: TrainingPlan["status"];
      skip_reason: string | null;
      notes: string;
    }> = [
      {
        date: tueDate,
        title: `Easy ${easyMin} นาที`,
        session_type: "Easy run",
        km: easyKm,
        min: easyMin,
        pace: 430,
        shoe: weekOffset >= -1 ? "New Balance Rebel v5" : "Xtep 2000km 3.0",
        priority: "normal",
        status: statusFor(tueDate),
        skip_reason: null,
        notes: `รายการซ้อม: Easy ${easyMin} นาที (Z2 HR 140-150)\nเป้าหมายหลัก: รักษาความสม่ำเสมอและรอบขา ≥168 spm\nเกณฑ์ผ่าน: Z2 ≥85% · ไม่เจ็บหน้าแข้งขวา`,
      },
      {
        date: thuDate,
        title: midTitle,
        session_type: midSessionType,
        km: easyKm,
        min: easyMin,
        pace: isQualityPhase ? 395 : 425,
        shoe: "New Balance Rebel v5",
        priority: isQualityPhase ? "high" : "normal",
        status: statusFor(thuDate, isFlareWeek),
        skip_reason: isFlareWeek ? "พักป้องกันหน้าแข้งขวาหลังมีอาการตึง 4/10" : null,
        notes: isQualityPhase
          ? `รายการซ้อม: WU 10 นาที (Z1-Z2) + Steady ${Math.max(15, easyMin - 18)} นาที (Z3) + CD 8 นาที\nเป้าหมายหลัก: กระตุ้นความทนทานแอโรบิกก่อน 10K\nเกณฑ์ผ่าน: ไม่เจ็บระหว่างและหลังวิ่ง 24 ชม.`
          : `รายการซ้อม: Easy ${easyMin} นาที (Z2 HR 144-150)\nเป้าหมายหลัก: คุมเพซสบาย หายใจคุยได้\nเกณฑ์ผ่าน: Drift ≤5 bpm · ไม่มีอาการตึงขา`,
      },
      {
        date: satDate,
        title: `Long ${longMin} นาที`,
        session_type: "Long run",
        km: longKm,
        min: longMin,
        pace: 435,
        shoe: weekOffset >= 0 ? "New Balance Rebel v5" : "ASICS Novablast 5",
        priority: "high",
        status: satDate === race10kDate ? "planned" : statusFor(satDate),
        skip_reason: null,
        notes: `รายการซ้อม: Long easy ${longMin} นาที (Z2 HR 140-152)\nเป้าหมายหลัก: ขยายฐานเวลาวันยาวแบบปลอดภัย\nเกณฑ์ผ่าน: จบแบบแรงเหลือ · เช้าวันอาทิตย์กดหน้าแข้งไม่เจ็บ`,
      },
    ];

    for (const item of entries) {
      usedDates.add(item.date);
      plans.push({
        id: `demo-plan-${item.date}`,
        plan_date: item.date,
        week_id: weekId,
        title: item.title,
        session_type: item.session_type,
        target_distance_km: item.km,
        target_duration_min: item.min,
        target_pace_sec_per_km: item.pace,
        intensity: isQualityPhase && item.session_type.includes("Tempo") ? "Z2–Z3" : "Z2 Easy",
        planned_shoe: item.shoe,
        priority: item.priority,
        status: item.status,
        skip_reason: item.skip_reason,
        notes: item.notes,
        created_at: `${weekMon}T06:00:00Z`,
      });
    }
  }

  // รับประกันว่า "วันนี้" มีแผนในปฏิทินเสมอไม่ว่าจะเปิดดูวันไหนของสัปดาห์
  if (!usedDates.has(today)) {
    plans.push({
      id: `demo-plan-${today}`,
      plan_date: today,
      week_id: thisWeek,
      title: "Easy 35 นาที",
      session_type: "Easy run",
      target_distance_km: 4.9,
      target_duration_min: 35,
      target_pace_sec_per_km: 425,
      intensity: "Z2 Easy",
      planned_shoe: "New Balance Rebel v5",
      priority: "normal",
      status: "planned",
      skip_reason: null,
      notes: "รายการซ้อม: Easy 35 นาที (คุม HR 144-150 bpm, Z2)\nเป้าหมายหลัก: วิ่งสบายถนอมหน้าแข้งขวาหลังนอนน้อย\nเกณฑ์ผ่าน: Z2 ≥85% · ไม่ตึงหน้าแข้งขวา",
      created_at: `${thisMonday}T06:00:00Z`,
    });
  }

  return plans.sort((a, b) => a.plan_date.localeCompare(b.plan_date));
}

function buildDemoStrengthPlan(today: string): StrengthPlan[] {
  const thisWeek = isoWeekId(today) ?? "2026-W50";
  const thisMonday = isoWeekStart(thisWeek) ?? today;

  // 6 สัปดาห์ล่าสุด (-5..0): ทำจริง 1 ครั้งจาก 8 ครั้งในช่วง 4 สัปดาห์ล่าสุด (13% < 25%) -> กระตุ้น Adherence Reality Check
  const weekConfigs: Array<{ offset: number; monStatus: StrengthPlan["status"]; wedStatus: StrengthPlan["status"]; note: string }> = [
    { offset: -5, monStatus: "skipped", wedStatus: "skipped", note: "Session D — ข้ามเพราะงานยุ่งช่วงเย็น" },
    { offset: -4, monStatus: "done", wedStatus: "skipped", note: "Session C — ทำครบ 3 เซต" },
    { offset: -3, monStatus: "skipped", wedStatus: "done", note: "Session D — ทำท่าง่าย glute bridge + clamshell" },
    { offset: -2, monStatus: "skipped", wedStatus: "skipped", note: "Session D — พักช่วงสังเกตหน้าแข้งขวา" },
    { offset: -1, monStatus: "skipped", wedStatus: "skipped", note: "Session C — ล้าจากการทำงาน" },
    {
      offset: 0,
      monStatus: thisMonday < today ? "skipped" : "planned",
      wedStatus: shiftDate(thisMonday, 2) < today ? "skipped" : "planned",
      note: "Session D — Lower Posterior Chain (shin-safe)",
    },
  ];

  const rows: StrengthPlan[] = [];
  for (const cfg of weekConfigs) {
    const mon = shiftDate(thisMonday, cfg.offset * 7);
    const wed = shiftDate(thisMonday, cfg.offset * 7 + 2);
    rows.push({
      id: `demo-str-${mon}`,
      plan_date: mon,
      session_type: "Core + Upper (Session C)",
      planned_moves: "Push-up 3×10 · KB Floor Press 3×8 · Plank 3×45s · Dead Bug 3×8",
      status: cfg.monStatus,
      actual_moves: cfg.monStatus === "done" ? "Push-up 3×10 · KB Floor Press 3×8 · Plank 3×45s" : null,
      notes: cfg.note,
      created_at: `${mon}T06:00:00Z`,
    });
    rows.push({
      id: `demo-str-${wed}`,
      plan_date: wed,
      session_type: "Lower Posterior (Session D)",
      planned_moves: "Glute Bridge 3×12 · Single-leg Glute Bridge 3×8 · KB RDL 3×10 · Clamshell 3×15",
      status: cfg.wedStatus,
      actual_moves: cfg.wedStatus === "done" ? "Glute Bridge 3×12 · Clamshell 3×15 · Bird Dog 3×8" : null,
      notes: cfg.note,
      created_at: `${wed}T06:00:00Z`,
    });
  }

  // เพิ่มนัดถัดไปอีก 2 วัน (นอกหน้าต่าง 8 สัปดาห์ถ้าอยู่สัปดาห์ถัดไป) เพื่อให้ "วันถัดไปที่วางแผนไว้" มีค่าเสมอ
  const nextDate = shiftDate(today, 2);
  if (!rows.some((r) => r.plan_date >= today && r.status === "planned")) {
    rows.push({
      id: `demo-str-${nextDate}`,
      plan_date: nextDate,
      session_type: "Lower Posterior (Session D)",
      planned_moves: "Glute Bridge 3×12 · Clamshell 3×15 · Bird Dog 3×8 · Wall Sit 2×25s",
      status: "planned",
      actual_moves: null,
      notes: "Session D — ทำแบบ shin-safe หลังวิ่งเบา",
      created_at: `${today}T06:00:00Z`,
    });
  }

  return rows.sort((a, b) => a.plan_date.localeCompare(b.plan_date));
}

function buildDemoTrainingLoad(today: string, runs: RunLog[]): TrainingLoadDay[] {
  const trimpByDay = new Map<string, number>();
  for (const run of runs) {
    trimpByDay.set(run.run_date, (trimpByDay.get(run.run_date) ?? 0) + (run.trimp ?? 0));
  }

  // 35 วันล่าสุดจบที่ CTL ~5.0 และ ACWR ~3.46 เพื่อแสดง Low-CTL Guardrail อย่างชัดเจน
  const totalDays = 35;
  const rows: TrainingLoadDay[] = [];
  for (let i = 0; i < totalDays; i++) {
    const offset = -(totalDays - 1) + i;
    const day = shiftDate(today, offset);
    const trimp = trimpByDay.get(day) ?? 0;

    // ฐาน CTL เริ่มต่ำ (~2.8) แล้วไต่ช้าๆ เป็น 5.0 ขณะที่ ATL พุ่งจาก 3 รันล่าสุดทำให้ ACWR แตะ 3.46
    const progress = i / (totalDays - 1);
    const ctl = Number((2.8 + progress * 2.2).toFixed(1));
    const atlBase = i < 25 ? 3.2 + (trimp > 0 ? 3.5 : 0) : 6.0 + ((i - 25) / 9) * 11.3;
    const atl = Number((i === totalDays - 1 ? 17.3 : atlBase).toFixed(1));
    const tsb = Number((ctl - atl).toFixed(1));
    const acwr = Number((i === totalDays - 1 ? 3.46 : atl / Math.max(2.5, ctl)).toFixed(2));

    rows.push({
      day,
      trimp,
      ctl,
      atl,
      tsb,
      acwr,
    });
  }
  return rows;
}

function buildDemoRaceGoals(today: string): RaceGoal[] {
  const race10kDate = shiftDate(today, 31);
  const raceHalfDate = shiftDate(today, 210);

  const splits10k: PacingSplit[] = [
    { km: 1, pace: "7:40", cum: "7:40", note: "ออกตัวช้ากว่าเป้า คุม HR <148", phase: "flat" },
    { km: 2, pace: "7:35", cum: "15:15", note: "จับจังหวะก้าวถี่ 170 spm", phase: "flat" },
    { km: 3, pace: "7:30", cum: "22:45", note: "เข้าเพซเฉลี่ยสบายๆ", phase: "flat" },
    { km: 4, pace: "7:35", cum: "30:20", note: "ขึ้นสะพานเบาๆ ไม่ฝืนก้าวยาว", phase: "climb" },
    { km: 5, pace: "7:25", cum: "37:45", note: "ลงสะพานปล่อยไหล เช็กหน้าแข้ง", phase: "descent" },
    { km: 6, pace: "7:30", cum: "45:15", note: "รับน้ำเล็กน้อย คุม Z2–Z3", phase: "flat" },
    { km: 7, pace: "7:28", cum: "52:43", note: "คงเพซนิ่ง อย่าเร่งตามกลุ่ม", phase: "flat" },
    { km: 8, pace: "7:25", cum: "1:00:08", note: "เข้าสู่ช่วงตัดสินใจ ถ้าไม่ตึงคงเพซต่อ", phase: "flat" },
    { km: 9, pace: "7:20", cum: "1:07:28", note: "ดันจังหวะเล็กน้อยแบบคุมหายใจ", phase: "flat" },
    { km: 10, pace: "7:12", cum: "1:14:40", note: "เข้าเส้นชัยอย่างปลอดภัย ปลอดอาการ", phase: "finish" },
  ];

  return [
    {
      id: "demo-goal-10k",
      race_slug: `${race10kDate}-10k-bangkok-run-series`,
      race_name: "Bangkok 10K Run Series",
      race_date: race10kDate,
      target_a_text: "1:15:00 (จบปลอดอาการหน้าแข้งขวา)",
      target_a_min: 75,
      target_b_text: "1:20:00 (วิ่งคุม Z2–Z3 สม่ำเสมอ)",
      target_c_text: "จบก่อน Cutoff 1:50:00 แบบไม่เจ็บซ้ำ",
      cutoff_min: 110,
      pacing_splits: splits10k,
      route_rules: [
        "กม.1–2 ห้ามออกตัวเร็วกว่า 7:30/km แม้ HR ยังต่ำ",
        "เช็กหน้าแข้งขวาทุก 3 กม. — ถ้าตึง >3/10 ลดความเร็วเป็นเดินสลับวิ่งทันที",
        "ใช้ New Balance Rebel v5 และใส่ถุงเท้ารัดข้อที่เคยซ้อมจริงแล้วเท่านั้น",
      ],
      tags: ["10k", "b-race", "return-to-run"],
      source_path: `goals/${race10kDate}-10k-bangkok-run-series.md`,
      updated_at: `${today}T08:00:00Z`,
    },
    {
      id: "demo-goal-21k",
      race_slug: `${raceHalfDate}-half-bangsaen21`,
      race_name: "Bangsaen21 Half Marathon",
      race_date: raceHalfDate,
      target_a_text: "2:25:00 (หลังปลดล็อก Gate 0–4 ครบ)",
      target_a_min: 145,
      target_b_text: "2:35:00 (จบแบบคุม HR สม่ำเสมอ)",
      target_c_text: "จบก่อน Cutoff 4:00:00 อย่างแข็งแรง",
      cutoff_min: 240,
      pacing_splits: null,
      route_rules: [
        "ต้องผ่าน Gate 0–3 (เคลียร์หน้าแข้งขวา + วิ่งยาว 16–18 km) ก่อนเข้าบล็อกเจาะเวลา",
      ],
      tags: ["half", "a-race", "21.1k"],
      source_path: `goals/${raceHalfDate}-half-bangsaen21.md`,
      updated_at: `${today}T08:00:00Z`,
    },
  ];
}

function buildDemoRaceReadiness(race10kDate: string): RaceReadiness[] {
  return [
    {
      id: "demo-race-readiness-10k",
      race_date: race10kDate,
      race_name: "Bangkok 10K Run Series",
      readiness_score: 64,
      activity_records: 14,
      long_runs: 3,
      quality_logs: 1,
      longest_distance_km: 8.2,
      fastest_quality_pace_sec_per_km: 393,
      vo2max: 43,
      coros_running_level: 54,
      coros_threshold_pace_sec_per_km: 355,
      coros_pred_5k_min: 31.8,
      coros_pred_10k_min: 68.5,
      coros_pred_half_min: 151.0,
      strengths: [
        "3 รันล่าสุดด้วย New Balance Rebel v5 ปลอดอาการหน้าแข้งขวา 100%",
        "Cadence ขยับจาก 166 เป็น 172 spm และ GCT ลดลงเหลือ 285 ms",
        "คุม Z2 ในวัน easy ล่าสุดได้ถึง 87% พร้อม drift เพียง 1.7 bpm",
      ],
      risks: [
        "เคสหน้าแข้งขวายังอยู่สถานะ OPEN — ห้ามเพิ่มระยะกระโดดเกิน 10–15%/สัปดาห์",
        "การนอนช่วงสัปดาห์นี้ยังแกว่ง (คืนล่าสุด 4h33) ต้องคุมก่อนวันแข่ง",
        "ฐาน CTL ยังต่ำ (~5.0) หลังช่วงลดโหลด จึงต้องเน้นจบสบายก่อนเร่งเวลา",
      ],
      race_decision:
        "ลงได้แบบ conservative goal (1:15–1:20) หาก 2 สัปดาห์ก่อนแข่งวิ่งยาว 45–50 นาทีได้โดยไม่มีอาการตึงหน้าแข้งขวา",
      milestones: [
        { name: "เคลียร์หน้าแข้งขวา 14 วันปลอดอาการ", due: shiftDate(race10kDate, -17), status: "upcoming" },
        { name: "Long run 50 นาที Z2 นิ่ง", due: shiftDate(race10kDate, -10), status: "planned" },
        { name: "Race day 10K", due: race10kDate, status: "planned" },
      ],
      result_time_min: null,
      result_distance_km: null,
      result_pace_sec_per_km: null,
      target_planned: "A",
      target_achieved: null,
      cutoff_buffer_min: null,
      result_note: null,
    },
  ];
}

function buildDemoGear(): GearMileage[] {
  return [
    {
      id: "demo-gear-rebel",
      shoe_slug: "new-balance-rebel-v5",
      shoe_name: "New Balance Rebel v5",
      total_km: 142.5,
      remaining_km: 457.5,
      used_percent: 24,
      role: "ซ้อม Easy / Speed / คุณภาพ (เบา ตอบสนองดี)",
      status: "ใช้งานหลัก (ปลอดอาการ)",
    },
    {
      id: "demo-gear-novablast",
      shoe_slug: "novablast-5",
      shoe_name: "ASICS Novablast 5",
      total_km: 318.0,
      remaining_km: 382.0,
      used_percent: 45,
      role: "Daily trainer / Long run ประจำวัน",
      status: "ใช้งาน (พักสลับเช็กหน้าแข้ง)",
    },
    {
      id: "demo-gear-xtep",
      shoe_slug: "xtep-2000-km-3",
      shoe_name: "Xtep 2000km 3.0",
      total_km: 215.0,
      remaining_km: 485.0,
      used_percent: 31,
      role: "Recovery / Easy เบาๆ",
      status: "ใช้งาน",
    },
  ];
}

function buildDemoBody(today: string): BodyComposition[] {
  const entries = [
    { offset: -56, weight: 76.2, bmi: 26.0, score: 72, fatPct: 24.1, fatMass: 18.4, subFat: 21.1, visc: 10, muscle: 54.4, musclePct: 71.4, skel: 31.8, water: 55.2, protein: 11.2, bone: 3.1, ffm: 57.8, bmr: 1588, age: 36 },
    { offset: -42, weight: 75.8, bmi: 25.9, score: 73, fatPct: 23.7, fatMass: 18.0, subFat: 20.8, visc: 10, muscle: 54.4, musclePct: 71.8, skel: 31.8, water: 55.5, protein: 11.2, bone: 3.1, ffm: 57.8, bmr: 1591, age: 35 },
    { offset: -28, weight: 75.4, bmi: 25.7, score: 74, fatPct: 23.3, fatMass: 17.6, subFat: 20.4, visc: 9, muscle: 54.5, musclePct: 72.3, skel: 31.9, water: 55.8, protein: 11.3, bone: 3.1, ffm: 57.8, bmr: 1594, age: 35 },
    { offset: -14, weight: 75.1, bmi: 25.6, score: 74, fatPct: 23.0, fatMass: 17.3, subFat: 20.1, visc: 9, muscle: 54.5, musclePct: 72.6, skel: 31.9, water: 56.0, protein: 11.3, bone: 3.1, ffm: 57.8, bmr: 1597, age: 35 },
    { offset: -7, weight: 74.8, bmi: 25.5, score: 75, fatPct: 22.7, fatMass: 17.0, subFat: 19.9, visc: 9, muscle: 54.5, musclePct: 72.9, skel: 32.0, water: 56.2, protein: 11.3, bone: 3.1, ffm: 57.8, bmr: 1599, age: 34 },
    { offset: 0, weight: 74.6, bmi: 25.4, score: 75, fatPct: 22.5, fatMass: 16.8, subFat: 19.7, visc: 9, muscle: 54.6, musclePct: 73.2, skel: 32.0, water: 56.4, protein: 11.4, bone: 3.1, ffm: 57.8, bmr: 1601, age: 34 },
  ];

  return entries.map((e) => {
    const measuredDate = shiftDate(today, e.offset);
    return {
      id: `demo-body-${measuredDate}`,
      measured_date: measuredDate,
      weight_kg: e.weight,
      bmi: e.bmi,
      body_score: e.score,
      body_fat_pct: e.fatPct,
      body_fat_mass_kg: e.fatMass,
      subcutaneous_fat_pct: e.subFat,
      visceral_fat_level: e.visc,
      muscle_mass_kg: e.muscle,
      muscle_pct: e.musclePct,
      skeletal_muscle_kg: e.skel,
      body_water_pct: e.water,
      protein_mass_kg: e.protein,
      bone_mineral_kg: e.bone,
      fat_free_mass_kg: e.ffm,
      bmr_kcal: e.bmr,
      body_age: e.age,
      source: "manual",
    };
  });
}

function buildDemoWeekly(runs: RunLog[]): WeeklySummary[] {
  const byWeek = new Map<string, RunLog[]>();
  for (const run of runs) {
    const weekId = isoWeekId(run.run_date);
    if (!weekId) continue;
    const list = byWeek.get(weekId) ?? [];
    list.push(run);
    byWeek.set(weekId, list);
  }

  return [...byWeek.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekId, list]) => {
      const totalDistance = Number(list.reduce((s, r) => s + (r.distance_km ?? 0), 0).toFixed(2));
      const totalDuration = Math.round(list.reduce((s, r) => s + (r.duration_min ?? 0), 0));
      const longCount = list.filter((r) => classifySession(r.session_type) === "long").length;
      const qualityCount = list.filter((r) => {
        const k = classifySession(r.session_type);
        return k === "tempo" || k === "vo2" || k === "test";
      }).length;
      const hasPain = list.some((r) => r.pain && !r.pain.includes("ไม่มี"));

      return {
        id: `demo-week-${weekId}`,
        week_id: weekId,
        total_distance_km: totalDistance,
        total_duration_min: totalDuration,
        run_count: list.length,
        long_run_count: longCount,
        quality_count: qualityCount,
        readiness_issues: hasPain ? "มีบันทึกตึงหน้าแข้งขวาในสัปดาห์นี้ — คุมโหลดไม่เพิ่มเวลา" : null,
        coach_recommendation: hasPain
          ? "ลดเวลาวิ่งลง 30% สลับมารองเท้า Xtep/Rebel v5 และเฝ้าดูอาการเช้าวันถัดไป"
          : "คุมความหนักใน Z2 ได้ดี ค่อยๆ เพิ่มเวลาวันยาวสัปดาห์ละ 2–5 นาทีเมื่อปลอดอาการ",
      };
    });
}

function buildDemoMonthly(runs: RunLog[]): MonthlySummary[] {
  const months = [...new Set(runs.map((r) => r.run_date.slice(0, 7)))].sort();
  return months.map((month, idx) => {
    const isLast = idx === months.length - 1;
    return {
      id: `demo-month-${month}`,
      month,
      coach_decision: isLast
        ? "โฟกัส Phase 0 Return-to-Run ด้วย New Balance Rebel v5 — ผล 3 รันล่าสุดปลอดอาการและรอบขาขึ้นถึง 172 spm"
        : "ช่วงปรับโหลดหลังพบอาการตึงหน้าแข้งขวาบน Novablast 5 — ลดความเร็วลงเพื่อรักษาฐานแอโรบิก",
      readiness_flags: isLast
        ? "ต้องนอนให้ถึง ≥6–7 ชม. และแก้ความสม่ำเสมอของ strength เป็น micro-session หลังวิ่ง"
        : "พบการตึงหน้าแข้งขวา 2 ครั้งช่วงปลายเดือน — เปิดเคสติดตามต่อเนื่อง",
    };
  });
}

function buildDemoIntensity(today: string): IntensityWeek[] {
  const thisWeek = isoWeekId(today) ?? "2026-W50";
  const thisMonday = isoWeekStart(thisWeek) ?? today;
  const profiles: Array<{ low: number; mod: number; high: number; model: string }> = [
    { low: 62, mod: 10, high: 2, model: "pyramidal" },
    { low: 52, mod: 6, high: 0, model: "pyramidal" },
    { low: 36, mod: 9, high: 2, model: "pyramidal" },
    { low: 52, mod: 6, high: 0, model: "pyramidal" },
    { low: 46, mod: 14, high: 12, model: "threshold-heavy" },
    { low: 33, mod: 2, high: 0, model: "pyramidal" },
  ];

  return profiles.map((p, idx) => {
    const weekMon = shiftDate(thisMonday, (idx - 5) * 7);
    const isoWeek = isoWeekId(weekMon) ?? thisWeek;
    const total = Math.max(1, p.low + p.mod + p.high);
    return {
      iso_week: isoWeek,
      low_min: p.low,
      moderate_min: p.mod,
      high_min: p.high,
      low_pct: Number(((p.low / total) * 100).toFixed(1)),
      moderate_pct: Number(((p.mod / total) * 100).toFixed(1)),
      high_pct: Number(((p.high / total) * 100).toFixed(1)),
      model: p.model,
    };
  });
}

function buildDemoEnergy(today: string): EnergyWeek[] {
  const thisWeek = isoWeekId(today) ?? "2026-W50";
  const thisMonday = isoWeekStart(thisWeek) ?? today;
  const weeks = [
    { run: 850, strength: 0, cardio: 60, minutes: 105, tdee: 2310, target: 1960 },
    { run: 645, strength: 110, cardio: 0, minutes: 95, tdee: 2290, target: 1940 },
    { run: 580, strength: 90, cardio: 40, minutes: 90, tdee: 2285, target: 1935 },
    { run: 440, strength: 0, cardio: 0, minutes: 58, tdee: 2245, target: 1895 },
    { run: 625, strength: 0, cardio: 0, minutes: 70, tdee: 2275, target: 1925 },
    { run: 545, strength: 0, cardio: 0, minutes: 67, tdee: 2265, target: 1915 },
  ];

  return weeks.map((w, idx) => {
    const weekMon = shiftDate(thisMonday, (idx - 5) * 7);
    const isoWeek = isoWeekId(weekMon) ?? thisWeek;
    const exercise = w.run + w.strength + w.cardio;
    return {
      id: `demo-energy-${isoWeek}`,
      iso_week: isoWeek,
      run_kcal: w.run,
      strength_kcal: w.strength,
      cardio_kcal: w.cardio,
      exercise_kcal: exercise,
      exercise_minutes: w.minutes,
      avg_daily_tdee_kcal: w.tdee,
      target_intake_kcal: w.target,
      deficit_target_kcal: 350,
      expected_kg_per_week: 0.32,
      has_estimated_duration: false,
      run_kcal_source: "device",
      pipeline_version: "2.1.0",
      updated_at: `${weekMon}T10:00:00Z`,
    };
  });
}

export function buildDemoData(today: string = todayIso()): DashboardData {
  const daily = buildDailyReadiness(today);
  const runs = buildDemoRuns(today);
  const injuries = buildDemoInjuries(today);
  const phases = buildDemoPhases(today);
  const raceGoals = buildDemoRaceGoals(today);
  const race10kDate = raceGoals[0].race_date;
  const plan = buildDemoPlan(today, race10kDate);
  const strengthPlan = buildDemoStrengthPlan(today);
  const trainingLoad = buildDemoTrainingLoad(today, runs);

  return {
    daily,
    runs,
    weekly: buildDemoWeekly(runs),
    gear: buildDemoGear(),
    races: buildDemoRaceReadiness(race10kDate),
    plan,
    strengthPlan,
    body: buildDemoBody(today),
    monthly: buildDemoMonthly(runs),
    injuries,
    raceGoals,
    profile: {
      ...DEFAULT_PROFILE,
      age: 34,
      weight_kg: 74.6,
      easy_pace_text: "7:00–7:30/km",
      updated_at: `${today}T08:00:00Z`,
    },
    criteria: DEFAULT_CRITERIA,
    gateRules: DEFAULT_GATE_RULES,
    phases,
    trainingLoad,
    intensity: buildDemoIntensity(today),
    energy: buildDemoEnergy(today),
  };
}
