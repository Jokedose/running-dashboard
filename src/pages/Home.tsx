import { useMemo } from "react";
import { Activity, AlertTriangle, Brain, CalendarCheck, Clock3, Cross, Flag, Flame, Footprints, Gauge, HeartPulse, Moon, ShieldCheck, Timer, Trophy, Zap } from "lucide-react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { ChartGradientDefs, ChartTooltip, chartAxis, chartColors, chartGrid, chartMargin } from "../components/ChartKit";
import { ConsistencyHeatmap } from "../components/ConsistencyHeatmap";
import { GateStepper } from "../components/GateStepper";
import { MetricCard } from "../components/MetricCard";
import { PageSummary } from "../components/PageSummary";
import { Panel } from "../components/Panel";
import { PhaseStrip } from "../components/PhaseStrip";
import { PlanTrajectoryChart } from "../components/PlanTrajectoryChart";
import { SuanRotFaiPm25Widget } from "../components/SuanRotFaiPm25Widget";
import { TodayQuickCard } from "../components/TodayQuickCard";
import { WeeklyHabitStrip } from "../components/WeeklyHabitStrip";
import type { DashboardData, RunLog, TrainingPhase, TrainingPlan } from "../types";
import { average, latest, todayIso } from "../utils/data";
import { buildTrainingContext, type TrainingContext } from "../utils/context";
import { evaluateRun, type RunEvaluation } from "../utils/evaluate";
import { km, minutes, pace, percent, raceTime, sessionLabel, shortDate, workoutSegments } from "../utils/format";
import { buildConsistencyHeatmap, buildGateSteps, buildPlanTrajectory } from "../utils/planVisuals";
import { classifySession, isSteadyAerobic, painLevel } from "../utils/session";
import { homeReadinessSummary } from "../utils/summary";
import { thaiText } from "../utils/thaiText";

/* ─────────────────────────────────────────────
   ReadinessRing — วงแหวนคะแนน readiness
   แสดงผล recovery_percent เป็น SVG ring
   ───────────────────────────────────────────── */
function ReadinessRing({
  score,
  tone = "neutral",
}: {
  score: number | null | undefined;
  tone?: "neutral" | "good" | "warn" | "hot";
}) {
  const pct = Math.max(0, Math.min(100, score ?? 0));
  const r = 52;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - pct / 100);

  const colors = {
    neutral: { stroke: "var(--color-primary)", glow: "rgba(79,138,120,0.18)" },
    good:    { stroke: "#2a7f62",              glow: "rgba(42,127,98,0.22)"  },
    warn:    { stroke: "#b08642",              glow: "rgba(176,134,66,0.22)" },
    hot:     { stroke: "#b0593f",              glow: "rgba(176,89,63,0.22)"  },
  };
  const c = colors[tone] ?? colors.neutral;

  return (
    <div className="readiness-ring">
      <svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true">
        <circle
          cx="66" cy="66" r={r}
          fill="none"
          stroke="rgba(79,138,120,0.12)"
          strokeWidth="10"
        />
        <circle
          cx="66" cy="66" r={r}
          fill="none"
          stroke={c.stroke}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transform: "rotate(-90deg)", transformOrigin: "66px 66px", transition: "stroke-dashoffset .6s ease" }}
        />
      </svg>
      <div className="readiness-ring-inner">
        <strong>{score == null ? "–" : `${score}`}</strong>
        <span>พร้อมซ้อม</span>
      </div>
    </div>
  );
}

function readinessTone(status: string | null): "neutral" | "good" | "warn" | "hot" {
  const s = (status ?? "").toLowerCase();
  if (s.includes("green") || s.includes("เขียว") || s.includes("ดี")) return "good";
  if (s.includes("yellow") || s.includes("เหลือง") || s.includes("ระวัง")) return "warn";
  if (s.includes("red") || s.includes("แดง") || s.includes("พัก")) return "hot";
  return "neutral";
}

/* ─────────────────────────────────────────────
   Context banners — widget stack ส่วนบน เรียงตาม TrainingContext
   (race recap → race week → injury) แสดงเฉพาะเมื่อบริบทเข้าเงื่อนไข
   ───────────────────────────────────────────── */

const BANNER_STYLE: Record<"celebrate" | "race" | "injury", { bg: string; border: string; color: string }> = {
  celebrate: { bg: "#d8eee5", border: "#2a7f62", color: "#1a6847" },
  race:      { bg: "#fef9ec", border: "#b08642", color: "#7a5300" },
  injury:    { bg: "#fee2e8", border: "#b0593f", color: "#9d1c37" },
};

function ContextBanner({
  kind,
  icon,
  title,
  detail,
  chips,
}: {
  kind: "celebrate" | "race" | "injury";
  icon: React.ReactNode;
  title: string;
  detail?: string | null;
  chips?: Array<string | null | undefined>;
}) {
  const style = BANNER_STYLE[kind];
  const shown = (chips ?? []).filter((chip): chip is string => Boolean(chip));
  return (
    <div
      style={{
        display: "flex", alignItems: "flex-start", gap: 12, padding: "14px 16px", borderRadius: 10,
        background: style.bg, borderLeft: `4px solid ${style.border}`,
      }}
    >
      <span style={{ color: style.border, marginTop: 2 }}>{icon}</span>
      <div style={{ display: "grid", gap: 6 }}>
        <strong style={{ color: style.color }}>{title}</strong>
        {detail && <span style={{ fontSize: "0.86rem", color: "var(--color-ink)" }}>{thaiText(detail)}</span>}
        {shown.length > 0 && (
          <div className="chip-row">
            {shown.map((chip) => (
              <span key={chip}>{chip}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ContextBanners({ ctx }: { ctx: TrainingContext }) {
  const banners: React.ReactNode[] = [];

  if (ctx.justRaced && ctx.lastRace) {
    const { goal, result, runLog } = ctx.lastRace;
    const time = result?.result_time_min ?? runLog?.duration_min ?? null;
    const paceValue = result?.result_pace_sec_per_km ?? runLog?.pace_sec_per_km ?? null;
    banners.push(
      <ContextBanner
        key="recap"
        kind="celebrate"
        icon={<Trophy size={20} />}
        title={`🎉 จบแข่ง ${goal.race_name ?? goal.race_slug} แล้ว — ช่วงนี้คือ recovery`}
        detail={result?.result_note ?? "เก็บผลไว้ที่หน้า Race — สัปดาห์นี้เน้นฟื้นตัว อย่ารีบกลับไป quality"}
        chips={[
          time != null ? `เวลา ${raceTime(time)}` : null,
          paceValue != null ? `เพซ ${pace(paceValue)}` : null,
          result?.target_achieved ? `เป้า ${result.target_achieved}` : null,
          result?.cutoff_buffer_min != null ? `เหลือจาก cutoff ${Math.round(result.cutoff_buffer_min)} นาที` : null,
        ]}
      />,
    );
  } else if (ctx.raceWeek && ctx.currentRace) {
    banners.push(
      <ContextBanner
        key="race-week"
        kind="race"
        icon={<Timer size={20} />}
        title={
          ctx.daysToRace === 0
            ? `🏁 วันนี้วันแข่ง ${ctx.currentRace.race_name ?? ctx.currentRace.race_slug}!`
            : `🏁 อีก ${ctx.daysToRace} วันถึง ${ctx.currentRace.race_name ?? ctx.currentRace.race_slug}`
        }
        detail="สัปดาห์แข่ง — ดู pacing plan และกติกาเส้นทางที่หน้า Race, งดของใหม่ทุกอย่าง"
        chips={[
          ctx.currentRace.target_a_text ? `เป้า A: ${ctx.currentRace.target_a_text}` : null,
          ctx.currentRace.cutoff_min != null ? `Cutoff ${raceTime(ctx.currentRace.cutoff_min)}` : null,
        ]}
      />,
    );
  }

  if (ctx.openInjury) {
    banners.push(
      <ContextBanner
        key="injury"
        kind="injury"
        icon={<Cross size={20} />}
        title={`อาการที่ต้องตาม: ${ctx.openInjury.title ?? ctx.openInjury.injury_slug} (${ctx.openInjury.status})`}
        detail={ctx.openInjury.current_rule ?? ctx.openInjury.trend}
        chips={[ctx.openInjury.last_symptom_date ? `อาการล่าสุด ${ctx.openInjury.last_symptom_date}` : null]}
      />,
    );
  }

  if (!banners.length) return null;
  return <div style={{ display: "grid", gap: 10 }}>{banners}</div>;
}

/* ─────────────────────────────────────────────
   Gate verdict — ผลจาก evaluateGate (rules จาก db)
   ───────────────────────────────────────────── */

function GateVerdict({ ctx }: { ctx: TrainingContext }) {
  const gate = ctx.gate;
  if (!gate || !gate.matched.length) return null;
  const tone = gate.severity === "ok" ? "good" : gate.severity === "caution" ? "warn" : "hot";
  const color = tone === "good" ? "#1a6847" : tone === "warn" ? "#7a5300" : "#9d1c37";
  const bg = tone === "good" ? "#d8eee5" : tone === "warn" ? "#fef9ec" : "#fee2e8";
  return (
    <Panel title="Readiness gate" subtitle="ตัดสินจากกติกา gate ที่ sync จาก repo" className="span-12">
      <div style={{ display: "grid", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 8, background: bg, borderLeft: `4px solid ${color}` }}>
          <span style={{ fontSize: 16 }}>{tone === "good" ? "✅" : tone === "warn" ? "⚠️" : "🛑"}</span>
          <span style={{ color: "var(--color-ink)", fontWeight: 650 }}>{thaiText(gate.decision)}</span>
        </div>
        <div className="chip-row">
          {gate.matched.map((rule) => (
            <span key={rule.rule_order}>{thaiText(rule.signal)}</span>
          ))}
          {gate.unverified.includes("hrv_status") && <span>ยังไม่ได้เทียบ HRV status</span>}
        </div>
      </div>
    </Panel>
  );
}

/* ─────────────────────────────────────────────
   Coach verdict — จาก evaluateRun (เกณฑ์ session_criteria ใน db)
   ───────────────────────────────────────────── */

function runVerdict(run: RunLog | undefined, evaluation: RunEvaluation | null) {
  if (!run) {
    return {
      tone: "neutral" as const,
      title: "ยังไม่มีผลวิ่งล่าสุด",
      message: "เมื่อ sync run log แล้ว หน้านี้จะสรุปว่าผ่านเกณฑ์ไหมและควรระวังอะไรต่อ",
      failed: [] as string[],
    };
  }
  const hasPain = painLevel(run.pain) !== "none";
  if (!evaluation || evaluation.verdict === "unknown") {
    return {
      tone: hasPain ? ("warn" as const) : ("neutral" as const),
      title: hasPain ? "ต้องเช็กอาการขาก่อน" : "Session นี้ไม่มีเกณฑ์ตัวเลข",
      message: hasPain
        ? "มี pain/soreness note ให้ดูอาการก่อน session ถัดไป"
        : "ดูตามบริบท (RPE, อากาศ, readiness) ประกอบ",
      failed: [] as string[],
    };
  }
  const failed = evaluation.checks.filter((check) => !check.ok).map((check) => `${check.label}: ${check.actual.toFixed(1)} (เกณฑ์ ${check.limit})`);
  if (evaluation.verdict === "pass") {
    return {
      tone: hasPain ? ("warn" as const) : ("good" as const),
      title: hasPain ? "ผ่านเกณฑ์ แต่ต้องเช็กอาการขา" : `ผ่านเกณฑ์ ${sessionLabel(run.session_type)}`,
      message: hasPain
        ? "ตัวเลขผ่านทุกข้อ แต่มี pain note — ดูอาการก่อน session คุณภาพครั้งถัดไป"
        : `ผ่านครบทั้ง ${evaluation.checks.length} ข้อของเกณฑ์ (sync จาก rules/session-criteria.md)`,
      failed,
    };
  }
  if (evaluation.verdict === "warn") {
    return {
      tone: "warn" as const,
      title: "ผ่านบางส่วน — มี 1 ข้อหลุดเกณฑ์",
      message: "ดูรายการที่หลุดด้านล่าง แล้วปรับใน session ถัดไป",
      failed,
    };
  }
  return {
    tone: "hot" as const,
    title: "หลุดเกณฑ์หลายข้อ",
    message: "ลดความหนัก/เพิ่ม recovery ก่อนกลับไปตามแผน",
    failed,
  };
}

/* ─────────────────────────────────────────────
   Plan schedule helpers — จัดกลุ่มแผนซ้อมตาม phase
   ───────────────────────────────────────────── */

function groupByPhase(rows: TrainingPlan[], phases: TrainingPhase[]) {
  const phaseFor = (date: string) => phases.find((p) => p.start_date <= date && date <= p.end_date) ?? null;
  const groups: { label: string; sub: string; items: TrainingPlan[] }[] = [];
  for (const row of rows) {
    const phase = phaseFor(row.plan_date);
    const label = phase?.phase_name ?? "อื่น ๆ";
    const sub = phase ? `${shortDate(phase.start_date)} – ${shortDate(phase.end_date)}` : "";
    const last = groups.at(-1);
    if (last?.label === label) {
      last.items.push(row);
    } else {
      groups.push({ label, sub, items: [row] });
    }
  }
  return groups;
}

function statusTone(status: TrainingPlan["status"]): "neutral" | "good" | "warn" | "hot" {
  if (status === "done") return "good";
  if (status === "adjusted") return "warn";
  if (status === "skipped") return "hot";
  return "neutral";
}

function priorityLabel(priority: TrainingPlan["priority"]) {
  if (priority === "race") return "วันแข่ง";
  if (priority === "high") return "สำคัญ";
  if (priority === "low") return "เบา";
  return "ปกติ";
}

function statusLabel(status: TrainingPlan["status"]) {
  if (status === "done") return "ทำแล้ว";
  if (status === "skipped") return "ข้าม";
  if (status === "adjusted") return "ปรับแผน";
  return "ตามแผน";
}

function plannedDistance(rows: TrainingPlan[]) {
  const total = rows.reduce((sum, item) => sum + (item.target_distance_km ?? 0), 0);
  return total ? total : null;
}

function completionLabel(rows: TrainingPlan[]) {
  if (!rows.length) return "0/0";
  const completed = rows.filter((item) => item.status === "done").length;
  return `${completed}/${rows.length}`;
}

function weekProgress(rows: TrainingPlan[]) {
  if (!rows.length) return 0;
  return Math.round((rows.filter((item) => item.status === "done").length / rows.length) * 100);
}

function noteField(item: TrainingPlan | null | undefined, label: string) {
  if (!item?.notes) return null;
  const line = item.notes.split("\n").find((part) => part.trim().startsWith(`${label}:`));
  return line?.split(":").slice(1).join(":").trim() || null;
}

function workoutDetail(item: TrainingPlan | null | undefined) {
  return noteField(item, "รายการซ้อม") ?? item?.intensity ?? item?.session_type ?? null;
}

function passCriteria(item: TrainingPlan | null | undefined) {
  return noteField(item, "เกณฑ์ผ่าน");
}

function sessionMeta(item: TrainingPlan) {
  const values = [
    item.target_distance_km ? km(item.target_distance_km) : null,
    item.target_duration_min ? minutes(item.target_duration_min) : null,
    item.target_pace_sec_per_km ? pace(item.target_pace_sec_per_km) : null,
    item.planned_shoe,
  ].filter(Boolean);
  return values.join(" · ");
}

/* ─────────────────────────────────────────────
   Home page — หน้าแรกของแดชบอร์ด รวม readiness วันนี้ +
   แผนซ้อม + เทรนด์ระยะสั้นไว้ที่เดียว (เดิมแยกเป็น Plan/Today)
   ───────────────────────────────────────────── */
export function Home({ data }: { data: DashboardData }) {
  const today = todayIso();
  const ctx = buildTrainingContext(data, today);
  const todayReadiness = ctx.todayReadiness ?? latest(data.daily, "log_date");
  const lastRun = ctx.lastRun ?? undefined;
  const tone = readinessTone(todayReadiness?.readiness_status ?? null);
  const evaluation = lastRun ? evaluateRun(lastRun, data.criteria) : null;
  const verdict = runVerdict(lastRun, evaluation);

  // ── Plan schedule ──
  const sortedPlan = [...data.plan].sort((a, b) => a.plan_date.localeCompare(b.plan_date));
  const upcoming = sortedPlan.filter((item) => item.plan_date >= today);
  const scheduleRows = upcoming.length ? upcoming : sortedPlan;
  const todayPlan = ctx.todayPlan ?? upcoming[0] ?? latest(sortedPlan, "plan_date");
  const activeWeek = todayPlan?.week_id ?? upcoming[0]?.week_id ?? null;
  const weekPlan = activeWeek ? sortedPlan.filter((item) => item.week_id === activeWeek) : upcoming.slice(0, 7);
  const currentGoal = ctx.currentRace;
  const nextRaceDate = currentGoal?.race_date ?? null;
  const raceCountdown = ctx.daysToRace;
  const plannedKm = plannedDistance(weekPlan);
  const progress = weekProgress(weekPlan);
  const phaseGroups = groupByPhase(scheduleRows, data.phases);

  // ── Today signals ──
  const recentRuns = data.runs.slice(-8);
  const totalDistance = data.runs.reduce((sum, run) => sum + (run.distance_km ?? 0), 0);
  const avgZ2 = average(data.runs.map((run) => run.z2_percent));

  const easyRuns = data.runs
    .filter((r) => isSteadyAerobic(r.session_type) && r.pace_sec_per_km != null)
    .slice(-10).map((r) => r.pace_sec_per_km as number);
  const paceConsistencyCoV = (() => {
    if (easyRuns.length < 3) return null;
    const avg = easyRuns.reduce((a, b) => a + b, 0) / easyRuns.length;
    const variance = easyRuns.reduce((acc, p) => acc + (p - avg) ** 2, 0) / easyRuns.length;
    return (Math.sqrt(variance) / avg) * 100;
  })();
  const consistencyTone: "neutral" | "good" | "warn" | "hot" =
    paceConsistencyCoV == null ? "neutral" : paceConsistencyCoV < 3 ? "good" : paceConsistencyCoV < 6 ? "warn" : "hot";

  const isQualityType = (v: string | null | undefined) => { const k = classifySession(v); return k === "tempo" || k === "vo2" || k === "test" || k === "race"; };
  const nextQuality = data.plan.filter((p) => p.plan_date >= today && isQualityType(p.session_type ?? p.title)).sort((a, b) => a.plan_date.localeCompare(b.plan_date))[0] ?? null;
  const nextQualityDays = nextQuality == null ? null : Math.max(0, Math.round((Date.parse(nextQuality.plan_date) - Date.parse(today)) / 86400000));

  const loadRatio = todayReadiness?.load_ratio ?? null;
  const acwrTone: "neutral" | "good" | "warn" | "hot" = loadRatio == null ? "neutral" : loadRatio >= 0.8 && loadRatio <= 1.3 ? "good" : loadRatio < 0.8 ? "warn" : loadRatio <= 1.5 ? "warn" : "hot";
  const acwrLabel = loadRatio == null ? "ไม่มีข้อมูล" : loadRatio < 0.8 ? "Detraining · เริ่มถดถอย" : loadRatio <= 1.3 ? "Optimized · zone ปลอดภัย" : loadRatio <= 1.5 ? "Functional overreach" : "Injury risk สูง — ลดโหลด";

  const latestHrv = todayReadiness?.hrv_avg_ms;
  const avgHrv7 = average(data.daily.slice(-8, -1).map((d) => d.hrv_avg_ms));
  const hrvTone: "neutral" | "good" | "warn" = latestHrv == null ? "neutral" : latestHrv >= (avgHrv7 ?? latestHrv) * 0.95 ? "good" : "warn";

  const readinessSummary = homeReadinessSummary({
    status: thaiText(todayReadiness?.readiness_status, "") || null,
    recommendation: thaiText(todayReadiness?.recommendation, "") || null,
    plannedSession: thaiText(todayReadiness?.planned_session, "") || null,
    recoveryPercent: todayReadiness?.recovery_percent ?? null,
    sleepMinutes: todayReadiness?.sleep_minutes ?? null,
    hrvMs: latestHrv ?? null,
    loadRatio,
    tone,
  });

  const coachAdvice = (() => {
    const advice: { tone: "good" | "warn" | "hot"; text: string }[] = [];
    if (todayReadiness?.recovery_percent != null && todayReadiness.recovery_percent < 60) advice.push({ tone: "hot", text: `Recovery ${todayReadiness.recovery_percent}% ต่ำ — ทำได้แค่ recovery easy` });
    if (latestHrv != null && avgHrv7 != null && latestHrv < avgHrv7 * 0.9) advice.push({ tone: "warn", text: `HRV ต่ำกว่า baseline 7 วัน — ลดความหนักลง` });
    if (todayReadiness?.sleep_minutes != null && todayReadiness.sleep_minutes < 330) advice.push({ tone: "warn", text: `นอนน้อย ${Math.round(todayReadiness.sleep_minutes / 60)}h — ห้ามทำ quality วันนี้` });
    if (loadRatio != null && loadRatio > 1.5) advice.push({ tone: "hot", text: `Load ratio ${loadRatio.toFixed(2)} สูงเสี่ยงบาดเจ็บ — พัก/easy 2-3 วัน` });
    if (painLevel(lastRun?.pain) !== "none") advice.push({ tone: "warn", text: `Run ล่าสุดมี pain note — เช็คก่อน quality ครั้งถัดไป` });
    if (lastRun?.cadence_spm != null && lastRun.cadence_spm < 165) advice.push({ tone: "warn", text: `Cadence ${lastRun.cadence_spm.toFixed(0)} spm ต่ำ — ฝึก cuing 170 ใน easy run` });
    if (!advice.length) advice.push({ tone: "good", text: "Signal ทุกตัวอยู่ในเกณฑ์ดี — ทำตามแผนได้เต็ม" });
    return advice;
  })();

  const recentDaily = data.daily.slice(-14).map((d) => ({ date: shortDate(d.log_date), hrv: d.hrv_avg_ms ?? null, sleepHours: d.sleep_minutes == null ? null : Math.round(d.sleep_minutes / 6) / 10 }));
  const chartRows = recentRuns.map((run) => ({ date: shortDate(run.run_date), distance: run.distance_km ?? 0, z2: run.z2_percent ?? null }));

  const gateSteps = useMemo(() => buildGateSteps(data, today), [data, today]);
  const trajectory = useMemo(() => buildPlanTrajectory(data, today), [data, today]);
  const heatmap = useMemo(() => buildConsistencyHeatmap(data.runs, today, 12), [data.runs, today]);

  return (
    <section className="page-stack home-dashboard">
      {/* ── Suan Rot Fai PM2.5 compact top bar ── */}
      <SuanRotFaiPm25Widget today={today} />

      {/* ── PWA Quick View Card for Today ── */}
      <TodayQuickCard
        todayPlan={ctx.todayPlan}
        todayReadiness={ctx.todayReadiness}
        gate={ctx.gate}
        profile={data.profile}
        criteria={data.criteria}
        gear={data.gear}
      />

      {/* ── Weekly Habit Strip (Mon–Sun) ── */}
      <WeeklyHabitStrip data={data} today={today} />

      {/* ── Context banners: race recap / race week / injury ── */}
      <ContextBanners ctx={ctx} />

      {/* ── Plan hero: session วันนี้ + นับถอยหลังวันแข่ง ── */}
      <div className={`home-hero ${tone}`}>
        <div className="home-hero-copy">
          <span className="readiness-status-badge">{currentGoal?.race_name ? `แผน ${currentGoal.race_name}` : "แผนซ้อม"}</span>
          <h2>{todayPlan ? sessionLabel(todayPlan.title) : "แผนพร้อมเริ่ม"}</h2>
          <p>
            {todayPlan
              ? `${todayPlan.plan_date} · ${sessionLabel(todayPlan.session_type, "ซ้อม")} · ${priorityLabel(todayPlan.priority)}`
              : "เพิ่มแผนลง Supabase แล้วหน้านี้จะสรุปสิ่งที่ต้องทำถัดไปให้อัตโนมัติ"}
          </p>
          <div className="hero-action-row">
            <a href="#/plan/race">ดูกราฟวันแข่ง</a>
          </div>
        </div>

        <div className="race-countdown">
          <span>เหลือ</span>
          <strong>{raceCountdown != null && raceCountdown >= 0 ? raceCountdown : 0}</strong>
          <small>{currentGoal?.race_name ? `วัน ${currentGoal.race_name}` : "วันแข่ง"}</small>
          <i>{nextRaceDate ?? "-"}</i>
        </div>
      </div>

      {/* ── Readiness ── ใช้แถบสรุปตัวเดียวกับหน้าอื่น โดยเก็บวงแหวนไว้เป็น aside */}
      <PageSummary
        summary={readinessSummary}
        aside={<ReadinessRing score={todayReadiness?.recovery_percent} tone={tone} />}
        actions={
          <div className="chip-row">
            <span>รองเท้า: {thaiText(todayReadiness?.recommended_shoe)}</span>
            <span>ชีพจรพัก: {todayReadiness?.resting_hr_bpm ?? "-"} bpm</span>
            {todayReadiness?.tags?.map((tag) => <span key={tag}>{thaiText(tag)}</span>)}
          </div>
        }
      />

      {/* ── Gate verdict + phase strip + "You Are Here" visuals ── */}
      <div className="content-grid">
        <GateVerdict ctx={ctx} />
        <PhaseStrip ctx={ctx} data={data} />
        <GateStepper steps={gateSteps} className="span-12" />
        <PlanTrajectoryChart points={trajectory} className="span-7" />
        <ConsistencyHeatmap matrix={heatmap} today={today} className="span-5" />
      </div>

      {/* ── Metric grid ── */}
      <div className="metric-grid">
        <MetricCard label="การฟื้นตัว" value={todayReadiness?.recovery_percent == null ? "-" : `${todayReadiness.recovery_percent}%`} detail="ค่าฟื้นตัวจาก COROS" icon={HeartPulse}
          trend={todayReadiness?.recovery_percent == null ? undefined : `${todayReadiness.recovery_percent >= 70 ? "↑" : "↓"} ${todayReadiness.recovery_percent}%`}
          trendTone={todayReadiness?.recovery_percent == null ? "neutral" : todayReadiness.recovery_percent >= 70 ? "good" : todayReadiness.recovery_percent >= 50 ? "warn" : "hot"} />
        <MetricCard label="การนอน" value={todayReadiness?.sleep_minutes == null ? "-" : minutes(todayReadiness.sleep_minutes)} detail={todayReadiness?.sleep_score == null ? undefined : `คะแนน ${todayReadiness.sleep_score}`} icon={Moon}
          trend={todayReadiness?.sleep_score == null ? undefined : todayReadiness.sleep_score >= 75 ? "↑ ดี" : "↓ น้อย"}
          trendTone={todayReadiness?.sleep_score == null ? "neutral" : todayReadiness.sleep_score >= 75 ? "good" : "warn"} />
        <MetricCard label="HRV" value={latestHrv == null ? "-" : `${latestHrv} ms`} detail={avgHrv7 == null ? undefined : `เฉลี่ย 7 วัน: ${avgHrv7.toFixed(0)} ms`} icon={Brain} tone={hrvTone}
          trend={latestHrv == null || avgHrv7 == null ? undefined : `${latestHrv >= avgHrv7 ? "↑" : "↓"} ${Math.abs(Math.round(latestHrv - avgHrv7))} ms`}
          trendTone={hrvTone === "good" ? "good" : "warn"} />
        <MetricCard label="ACWR (load ratio)" value={loadRatio == null ? "-" : loadRatio.toFixed(2)} detail={acwrLabel} icon={Flame} tone={acwrTone}
          trend={loadRatio == null ? undefined : loadRatio <= 1.3 ? "คงที่" : `↑ ${loadRatio.toFixed(2)}`}
          trendTone={acwrTone === "good" ? "neutral" : acwrTone} />
        <MetricCard label="ระยะรวม" value={km(totalDistance)} detail={`เฉลี่ย Z2 ${percent(avgZ2)}`} icon={Activity} />
        <MetricCard label="ระยะตามแผน" value={km(plannedKm)} detail="รวมในสัปดาห์นี้" icon={CalendarCheck} />
        <MetricCard label="ความคืบหน้าสัปดาห์" value={`${progress}%`} detail="รายการซ้อมที่ทำแล้ว" icon={Flag} tone={progress >= 60 ? "good" : "neutral"} />
        <MetricCard label="Quality session ถัดไป"
          value={nextQualityDays == null ? "-" : nextQualityDays === 0 ? "วันนี้" : `อีก ${nextQualityDays} วัน`}
          detail={nextQuality == null ? "ไม่มีในแผน" : `${nextQuality.plan_date} · ${nextQuality.session_type ?? nextQuality.title}`}
          icon={Zap} tone={nextQualityDays != null && nextQualityDays <= 2 ? "warn" : "neutral"} />
        <MetricCard label="Pace consistency"
          value={paceConsistencyCoV == null ? "-" : `${paceConsistencyCoV.toFixed(1)}%`}
          detail={paceConsistencyCoV == null ? "ต้องมี easy runs ≥3 ครั้ง" : paceConsistencyCoV < 3 ? "นิ่งมาก · pacing skill ดี" : paceConsistencyCoV < 6 ? "ปกติ · ปรับได้อีก" : "เพซแกว่ง · เน้น cuing pace"}
          icon={Gauge} tone={consistencyTone} />
      </div>

      {/* ── Next session card (mobile-friendly detail) ── */}
      <div className="mobile-plan-stack">
        <article className={`next-session-card ${statusTone(todayPlan?.status ?? null)}`}>
          <div>
            <span>รายการถัดไป</span>
            <strong>{sessionLabel(todayPlan?.title, "ยังไม่มีแผน")}</strong>
            {(() => {
              const segments = todayPlan ? workoutSegments(workoutDetail(todayPlan)) : [];
              if (!todayPlan) return <p>เพิ่มรายการซ้อมเพื่อเริ่มติดตาม</p>;
              // หลาย segment (WU/main/CD) -> แยกรายรอบให้เห็น HR/pace ชัด แทนอัดบรรทัดเดียว
              if (segments.length > 1) {
                return (
                  <ol className="clean-list" style={{ marginTop: 4 }}>
                    {segments.map((segment, i) => <li key={i}>{segment}</li>)}
                  </ol>
                );
              }
              return <p>{workoutDetail(todayPlan)}</p>;
            })()}
          </div>
          <div className="session-pills">
            <span>
              <Activity size={14} />
              {km(todayPlan?.target_distance_km)}
            </span>
            <span>
              <Clock3 size={14} />
              {minutes(todayPlan?.target_duration_min)}
            </span>
            <span>
              <Gauge size={14} />
              {pace(todayPlan?.target_pace_sec_per_km)}
            </span>
            {todayPlan?.planned_shoe && (
              <span>
                <Footprints size={14} />
                {thaiText(todayPlan.planned_shoe)}
              </span>
            )}
          </div>
          {todayPlan && (
            <div className="plan-detail-block">
              {noteField(todayPlan, "เป้าหมายหลัก") && (
                <p>
                  <b>เป้าหมาย:</b> {noteField(todayPlan, "เป้าหมายหลัก")}
                </p>
              )}
              {passCriteria(todayPlan) && (
                <p>
                  <b>เกณฑ์ผ่าน:</b> {passCriteria(todayPlan)}
                </p>
              )}
              {todayPlan.skip_reason && (
                <p style={{ color: todayPlan.status === "skipped" ? "#9d1c37" : "#7a5300" }}>
                  <b>{todayPlan.status === "skipped" ? "ข้ามเพราะ:" : "ปรับเพราะ:"}</b> {todayPlan.skip_reason}
                </p>
              )}
              <small>{statusLabel(todayPlan.status)} · {priorityLabel(todayPlan.priority)}</small>
            </div>
          )}
        </article>
      </div>

      {/* ── Content grid ── */}
      <div className="content-grid">
        <Panel title="This week's focus" subtitle={activeWeek ?? "แสดงจากแผนที่กำลังจะมาถึง"} className="span-12">
          <div className="plan-focus-grid smart-plan-grid">
            {weekPlan.slice(0, 4).map((item) => (
              <article className={`plan-focus-card ${item.priority ?? "normal"}`} key={item.id}>
                <span>{item.plan_date}</span>
                <strong>{sessionLabel(item.title)}</strong>
                <p>{workoutDetail(item)}</p>
                {passCriteria(item) && <small>{passCriteria(item)}</small>}
              </article>
            ))}
            {!weekPlan.length && <p className="run-note">ยังไม่มีแผนในฐานข้อมูล</p>}
          </div>
        </Panel>

        <Panel title="Latest run" subtitle={lastRun?.run_date ?? "ยังไม่มีบันทึกวิ่ง"} className="span-5">
          <div className="latest-run">
            <strong>{sessionLabel(lastRun?.session_type)}</strong>
            <div className="mini-metrics">
              <span>{km(lastRun?.distance_km)}</span><span>{minutes(lastRun?.duration_min)}</span>
              <span>{pace(lastRun?.pace_sec_per_km)}</span><span>Z2 {percent(lastRun?.z2_percent)}</span>
              {lastRun?.avg_hr_bpm != null && <span>ชีพจร {lastRun.avg_hr_bpm} bpm</span>}
              {lastRun?.drift_bpm != null && <span>Drift {lastRun.drift_bpm.toFixed(1)} bpm</span>}
            </div>
            {lastRun?.note && <p className="run-note">{thaiText(lastRun.note)}</p>}
          </div>
        </Panel>

        <Panel title="Coach verdict" subtitle="ตัดสินจากเกณฑ์ราย session type ใน db" className="span-7">
          <div className={`coach-verdict ${verdict.tone}`}>
            <div className="coach-verdict-icon">{verdict.tone === "good" ? <ShieldCheck size={24} /> : <AlertTriangle size={24} />}</div>
            <div>
              <strong>{verdict.title}</strong><p>{verdict.message}</p>
              {verdict.failed.length > 0 && (
                <div className="chip-row" style={{ marginBottom: 6 }}>
                  {verdict.failed.map((item) => (
                    <span key={item}>⚠️ {item}</span>
                  ))}
                </div>
              )}
              <div className="mini-metrics">
                <span>RPE {thaiText(lastRun?.rpe)}</span><span>ขา/อาการ: {thaiText(lastRun?.pain, "ไม่มีข้อมูล")}</span>
                <span>Decoupling {percent(lastRun?.decoupling_percent)}</span><span>รองเท้า {thaiText(lastRun?.shoe_slug)}</span>
              </div>
            </div>
          </div>
        </Panel>

        <Panel title="🤖 Smart coach advice" subtitle="คำแนะนำจากสัญญาณรวม" className="span-12">
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {coachAdvice.map((a, i) => {
              const color = a.tone === "hot" ? "#9d1c37" : a.tone === "warn" ? "#7a5300" : "#1a6847";
              const bg = a.tone === "hot" ? "#fee2e8" : a.tone === "warn" ? "#fef9ec" : "#d8eee5";
              const icon = a.tone === "hot" ? "🛑" : a.tone === "warn" ? "⚠️" : "✅";
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 8, background: bg, borderLeft: `4px solid ${color}` }}>
                  <span style={{ fontSize: 16 }}>{icon}</span>
                  <span style={{ color: "var(--color-ink)", fontWeight: 600, fontSize: "0.88rem" }}>{a.text}</span>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel title="HRV · Sleep (14 days)" subtitle="HRV ms (เส้น) · ชั่วโมงนอน (แท่ง)" className="span-6">
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={recentDaily} margin={chartMargin}>
              <ChartGradientDefs /><CartesianGrid {...chartGrid} />
              <XAxis dataKey="date" {...chartAxis} /><YAxis yAxisId="left" {...chartAxis} />
              <YAxis yAxisId="right" orientation="right" domain={[0, 12]} {...chartAxis} />
              <ChartTooltip />
              <Bar yAxisId="right" dataKey="sleepHours" fill="url(#sleepBar)" radius={[6, 6, 0, 0]} name="นอน (ชม.)" />
              <Line yAxisId="left" dataKey="hrv" stroke={chartColors.primary} strokeWidth={3} dot={{ r: 3, fill: chartColors.primary, strokeWidth: 0 }} activeDot={{ r: 6, strokeWidth: 0 }} name="HRV ms" connectNulls={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Progress overview" subtitle="ระยะและ Z2 จากบันทึกวิ่งล่าสุด" className="span-6">
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={chartRows} margin={chartMargin}>
              <ChartGradientDefs /><CartesianGrid {...chartGrid} />
              <XAxis dataKey="date" {...chartAxis} /><YAxis yAxisId="left" {...chartAxis} />
              <YAxis yAxisId="right" orientation="right" {...chartAxis} />
              <ChartTooltip />
              <Bar yAxisId="left" dataKey="distance" fill="url(#primaryBar)" radius={[8, 8, 0, 0]} name="ระยะ km" />
              <Line yAxisId="right" dataKey="z2" stroke={chartColors.accent} strokeWidth={3} dot={{ r: 3, fill: chartColors.accent, strokeWidth: 0 }} activeDot={{ r: 6, strokeWidth: 0 }} name="Z2 %" connectNulls={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Upcoming sessions" subtitle="จัดกลุ่มตาม Phase · sync จาก repo schedule" className="span-12">
          <div
            className="upcoming-training-scroll"
            style={{ maxHeight: "min(65vh, 480px)", overflowX: "auto", overflowY: "auto" }}
          >
            <div className="mobile-schedule-list">
              {phaseGroups.map(({ label, sub, items }, groupIdx) => (
                <div key={`${label}-${groupIdx}`}>
                  <div
                    style={{
                      padding: "6px 12px",
                      marginTop: "8px",
                      background: "var(--surface-raised, rgba(255,255,255,0.06))",
                      borderRadius: "6px",
                      display: "flex",
                      alignItems: "baseline",
                      gap: "8px",
                    }}
                  >
                    <strong style={{ fontSize: "0.8rem", letterSpacing: "0.04em" }}>{label}</strong>
                    {sub && <span style={{ fontSize: "0.72rem", opacity: 0.6 }}>{sub}</span>}
                  </div>
                  {items.map((item) => (
                    <article key={item.id}>
                      <time>{item.plan_date.slice(5)}</time>
                      <div>
                        <strong>{sessionLabel(item.title)}</strong>
                        <span>{workoutDetail(item)}</span>
                        <em>{sessionMeta(item) || "ไม่มี metric เพิ่มเติม"}</em>
                        {item.skip_reason && (
                          <em style={{
                            color: item.status === "skipped" ? "#9d1c37" : "#7a5300",
                            fontStyle: "italic",
                            fontSize: "0.72rem",
                          }}>
                            {item.status === "skipped" ? "ข้ามเพราะ: " : "ปรับเพราะ: "}{item.skip_reason}
                          </em>
                        )}
                      </div>
                      <small className={`table-status ${item.status ?? "planned"}`}>{statusLabel(item.status ?? null)}</small>
                    </article>
                  ))}
                </div>
              ))}
              {!sortedPlan.length && <p className="run-note">ยังไม่มีข้อมูลแผนซ้อม</p>}
            </div>
          </div>
        </Panel>
      </div>
    </section>
  );
}
