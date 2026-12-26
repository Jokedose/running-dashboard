import type { ComponentType } from "react";

export type DailyReadiness = {
  id: string;
  log_date: string;
  readiness_status: string | null;
  recommendation: string | null;
  planned_session: string | null;
  recommended_shoe: string | null;
  recovery_percent: number | null;
  sleep_score: number | null;
  sleep_minutes: number | null;
  hrv_avg_ms: number | null;
  resting_hr_bpm: number | null;
  load_ratio: number | null;
  tags: string[] | null;
};

// ราย lap จาก .fit (run_logs.laps jsonb) — ปุ่ม lap/auto-lap ของนาฬิกา
// สอดคล้องกับโครงแผน: WU/main/CD, ต่อ rep, หรือ auto-lap ต่อ กม.
export type RunLap = {
  i: number;
  start_s: number;
  elapsed_s: number;
  distance_km: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  pace_s: number | null;
  z1: number;
  z2: number;
  z3: number;
  z4: number;
  z5: number;
  cadence_spm: number | null;
  kind: "work" | "steady";
};

export type RunLog = {
  id: string;
  run_date: string;
  session_type: string | null;
  laps: RunLap[] | null;
  distance_km: number | null;
  duration_min: number | null;
  pace_sec_per_km: number | null;
  avg_hr_bpm: number | null;
  hr_max_bpm: number | null;
  z1_percent: number | null;
  z2_percent: number | null;
  z3_percent: number | null;
  z4_percent: number | null;
  z5_percent: number | null;
  sweet_spot_percent: number | null;
  drift_bpm: number | null;
  /** Legacy: drift as a percent of average HR, despite the name. */
  decoupling_percent: number | null;
  /** Aerobic decoupling (Pa:HR) — the metric the <5% criterion refers to. */
  decoupling_pahr_percent: number | null;
  /** Banister TRIMP for the session. */
  trimp: number | null;
  /**
   * kcal ของรันครั้งนี้ แบบ net (ไม่รวม BMR) เหมือนทุกคอลัมน์ kcal ใน energy_weekly
   * — ตัวเลขจากนาฬิกา/แอปอาหารเป็น gross จึงสูงกว่าเสมอ เอามาเทียบตรง ๆ ไม่ได้
   * null = ฐานยังไม่ได้ apply migration 014 หรือรันนั้นไม่มีเวลาให้คำนวณ
   */
  kcal_net: number | null;
  /** 'coros-device' (จากนาฬิกา) · 'keytel-hr' หรือ 'met' (จากสมการ ซึ่งให้ค่าสูงกว่า ~30%) */
  kcal_source: string | null;
  /**
   * Pipeline version that computed this row (running-results scripts/version.py).
   * A MAJOR difference between rows means a metric changed meaning and the
   * values must not be drawn on one axis — see mixedPipelineVersions().
   */
  pipeline_version: string | null;
  cadence_spm: number | null;
  power_w: number | null;
  gct_ms: number | null;
  stride_cm: number | null;
  temperature_c: number | null;
  humidity_percent: number | null;
  weather: string | null;
  /** สภาพ ณ เวลาวิ่ง — optional เพราะฐานที่ยังไม่ apply migration 016 ไม่มีคอลัมน์เหล่านี้ */
  feels_like_c?: number | null;
  wind_kmh?: number | null;
  /** ค่าประเมินจากแบบจำลอง Open-Meteo ที่กึ่งกลางเวลาวิ่ง ไม่ใช่ค่าจากเครื่องวัด */
  pm25_ugm3?: number | null;
  shoe_slug: string | null;
  rpe: string | null;
  pain: string | null;
  note: string | null;
};

export type WeeklySummary = {
  id: string;
  week_id: string;
  total_distance_km: number | null;
  total_duration_min: number | null;
  run_count: number | null;
  long_run_count: number | null;
  quality_count: number | null;
  readiness_issues: string | null;
  coach_recommendation: string | null;
};

export type GearMileage = {
  id: string;
  shoe_slug: string;
  shoe_name: string | null;
  total_km: number | null;
  remaining_km: number | null;
  role: string | null;
  status: string | null;
  used_percent: number | null;
};

export type RaceReadiness = {
  id: string;
  race_date: string;
  race_name: string;
  readiness_score: number | null;
  activity_records: number | null;
  long_runs: number | null;
  quality_logs: number | null;
  longest_distance_km: number | null;
  fastest_quality_pace_sec_per_km: number | null;
  vo2max: number | null;
  coros_running_level: number | null;
  coros_threshold_pace_sec_per_km: number | null;
  coros_pred_5k_min: number | null;
  coros_pred_10k_min: number | null;
  coros_pred_half_min: number | null;
  strengths: string[] | null;
  risks: string[] | null;
  race_decision: string | null;
  milestones: Milestone[] | null;
  result_time_min: number | null;
  result_distance_km: number | null;
  result_pace_sec_per_km: number | null;
  target_planned: string | null;
  target_achieved: string | null;
  cutoff_buffer_min: number | null;
  result_note: string | null;
};

export type Milestone = {
  name: string;
  due: string;
  status: "done" | "upcoming" | "planned" | "skipped";
};

export type TrainingPlan = {
  id: string;
  plan_date: string;
  week_id: string | null;
  title: string;
  session_type: string | null;
  target_distance_km: number | null;
  target_duration_min: number | null;
  target_pace_sec_per_km: number | null;
  intensity: string | null;
  planned_shoe: string | null;
  priority: "low" | "normal" | "high" | "race" | null;
  status: "planned" | "done" | "skipped" | "adjusted" | null;
  skip_reason: string | null;
  notes: string | null;
  created_at: string | null;
};

export type StrengthPlan = {
  id: string;
  plan_date: string;
  session_type: string | null;
  planned_moves: string | null;
  status: "planned" | "done" | "skipped" | null;
  actual_moves: string | null;
  notes: string | null;
  created_at: string | null;
};

export type TrainingPhase = {
  id: string;
  phase_name: string;
  start_date: string;
  end_date: string;
  sort_order: number;
};

export type MonthlySummary = {
  id: string;
  month: string;
  coach_decision: string | null;
  readiness_flags: string | null;
};

export type BodyComposition = {
  id: string;
  measured_date: string;
  weight_kg: number | null;
  bmi: number | null;
  body_score: number | null;
  body_fat_pct: number | null;
  body_fat_mass_kg: number | null;
  subcutaneous_fat_pct: number | null;
  visceral_fat_level: number | null;
  muscle_mass_kg: number | null;
  muscle_pct: number | null;
  skeletal_muscle_kg: number | null;
  body_water_pct: number | null;
  protein_mass_kg: number | null;
  bone_mineral_kg: number | null;
  fat_free_mass_kg: number | null;
  bmr_kcal: number | null;
  body_age: number | null;
  source: string | null;
};

export type InjuryStatus = {
  injury_slug: string;
  title: string | null;
  status: "OPEN" | "HEALING" | "CLOSED" | string;
  is_open: boolean;
  last_symptom_date: string | null;
  last_updated_date: string | null;
  trend: string | null;
  care: string | null;
  current_rule: string | null;
  tags: string[] | null;
  source_path: string | null;
  updated_at: string | null;
};

export type PacingSplit = {
  km: number;
  pace: string;
  cum: string;
  note: string;
  phase: "climb" | "flat" | "descent" | "finish";
};

export type RaceGoal = {
  id: string;
  race_slug: string;
  race_name: string | null;
  race_date: string;
  target_a_text: string | null;
  target_a_min: number | null;
  target_b_text: string | null;
  target_c_text: string | null;
  cutoff_min: number | null;
  pacing_splits: PacingSplit[] | null;
  route_rules: string[] | null;
  tags: string[] | null;
  source_path: string | null;
  updated_at: string | null;
};

export type HrZone = {
  zone: string;
  min: number | null;
  max: number | null;
  label: string | null;
};

export type RunnerProfile = {
  user_id: string;
  age: number | null;
  weight_kg: number | null;
  resting_hr_bpm: number | null;
  hr_max_bpm: number | null;
  hrr_bpm: number | null;
  easy_hr_min: number | null;
  easy_hr_max: number | null;
  easy_hr_ceiling: number | null;
  sweet_spot_min: number | null;
  sweet_spot_max: number | null;
  zones: HrZone[];
  easy_pace_text: string | null;
  updated_at: string | null;
};

export type SessionCriteria = {
  id: string;
  session_kind: string;
  z2_min_percent: number | null;
  drift_max_bpm: number | null;
  decoupling_max_percent: number | null;
  hr_avg_max_bpm: number | null;
  z4z5_max_percent: number | null;
  notes_good: string[] | null;
  notes_fix: string[] | null;
  notes_avoid: string[] | null;
};

// เงื่อนไข machine จาก rules/readiness-gate.md — ทุก key เป็น optional
// clause ที่ประเมินไม่ได้ (ไม่มีข้อมูล) ทำให้ rule นั้นไม่ match (ดู evaluateGate)
export type GateCondition = {
  recovery_min?: number;
  hrv_status?: string[];
  sleep_min_h?: number;
  sleep_max_h?: number;
  load_ratio_min?: number;
  load_ratio_max?: number;
  load_ratio_over?: number;
  prev_run_pain?: boolean;
  rain?: boolean;
};

export type GateSeverity = "ok" | "caution" | "stop";

export type ReadinessGateRule = {
  id: string;
  rule_order: number;
  signal: string;
  condition: GateCondition;
  decision: string;
  severity: GateSeverity;
};

/* Daily training load. Computed in running-results (scripts/training_load.py)
   and synced, not recomputed here — one implementation of the EWMA maths. */
export type TrainingLoadDay = {
  day: string;
  /** Banister TRIMP: session time weighted by heart rate, not distance. */
  trimp: number;
  /** Fitness — EWMA of daily load over 42 days. */
  ctl: number | null;
  /** Fatigue — EWMA over 7 days. */
  atl: number | null;
  /** Form = CTL − ATL. */
  tsb: number | null;
  /** EWMA acute:chronic ratio (7:28d). Null until 28 days of history exist. */
  acwr: number | null;
};

export type IntensityWeek = {
  iso_week: string;
  low_min: number;
  moderate_min: number;
  high_min: number;
  low_pct: number | null;
  moderate_pct: number | null;
  high_pct: number | null;
  /** "pyramidal" | "polarized" | threshold-heavy — the shape the week came out as. */
  model: string | null;
};

/* Weekly energy balance. Computed in running-results (scripts/energy.py) and
   synced — the dashboard only reads it.

   ⚠️ ทุกคอลัมน์ที่ลงท้ายด้วย _kcal ของการซ้อมเป็น **net** (พลังงานส่วนที่เกิน
   จากการนอนเฉย ๆ) ไม่ใช่ gross แบบที่นาฬิกา/แอปอาหารส่วนใหญ่รายงาน — เพราะ
   avg_daily_tdee_kcal นับ BMR ไว้แล้ว การเอา BMR มาบวกซ้ำในหน้าเว็บจะทำให้
   TDEE เกินจริงราววันละหนึ่งพันกว่า kcal */
export type EnergyWeek = {
  id: string;
  iso_week: string;
  /** net kcal จากการวิ่งในสัปดาห์นั้น — ความแม่นขึ้นกับ run_kcal_source */
  run_kcal: number | null;
  strength_kcal: number | null;
  cardio_kcal: number | null;
  /** รวมทั้งสามหมวด — ใช้เป็นตัวตั้งของ TDEE เฉลี่ยราย 7 วัน */
  exercise_kcal: number | null;
  exercise_minutes: number | null;
  /** BMR × 1.35 + kcal การซ้อมเฉลี่ยราย 7 วัน — ตัวเดียวในตารางนี้ที่รวม BMR */
  avg_daily_tdee_kcal: number | null;
  target_intake_kcal: number | null;
  deficit_target_kcal: number | null;
  expected_kg_per_week: number | null;
  /** true = มี strength session ที่เดานาทีจากจำนวนเซต ตัวเลขสัปดาห์นั้นจึงหยาบกว่า */
  has_estimated_duration: boolean | null;
  /**
   * 'device' = active calories จากนาฬิกา · 'estimate' = สมการ Keytel ซึ่งให้ค่า
   * สูงกว่านาฬิกาประมาณ 30% สำหรับนักวิ่งคนนี้ · 'mixed' = ปนกันภายในสัปดาห์
   * สองแหล่งนี้ต่างระดับกันมากเกินกว่าจะลากเป็นเทรนด์เส้นเดียวโดยไม่เตือน
   */
  run_kcal_source: string | null;
  pipeline_version: string | null;
  updated_at: string | null;
};

export type DashboardData = {
  daily: DailyReadiness[];
  runs: RunLog[];
  weekly: WeeklySummary[];
  gear: GearMileage[];
  races: RaceReadiness[];
  plan: TrainingPlan[];
  strengthPlan: StrengthPlan[];
  body: BodyComposition[];
  monthly: MonthlySummary[];
  injuries: InjuryStatus[];
  raceGoals: RaceGoal[];
  profile: RunnerProfile | null;
  criteria: SessionCriteria[];
  gateRules: ReadinessGateRule[];
  phases: TrainingPhase[];
  trainingLoad: TrainingLoadDay[];
  intensity: IntensityWeek[];
  energy: EnergyWeek[];
};

export type LoadState = "idle" | "loading" | "ready" | "error";

export type PrimaryRoute = "today" | "plan" | "analytics" | "body" | "log";
export type PlanTab = "calendar" | "race";
export type AnalyticsTab = "zone2" | "load" | "trends" | "reports";
export type BodyTab = "injury" | "strength" | "fatloss" | "profile";
export type SubTabKey = PlanTab | AnalyticsTab | BodyTab;

export type RouteState = {
  route: PrimaryRoute;
  tab?: SubTabKey;
};

export type NavItem = {
  key: PrimaryRoute;
  label: string;
  icon: ComponentType<{ size?: number }>;
};
