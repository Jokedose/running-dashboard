import { useMemo, useState } from "react";
import { Beer, Check, Play } from "lucide-react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { ChartTooltip, chartAxis, chartColors, chartGrid } from "../components/ChartKit";
import { MoveFigure } from "../components/MoveFigure";
import { MoveMedia } from "../components/MoveMedia";
import { PageSummary } from "../components/PageSummary";
import { Panel } from "../components/Panel";
import { ProgressBar } from "../components/ProgressBar";
import { WorkoutPlayer } from "../components/WorkoutPlayer";
import { movesByKey, sessionsById } from "../data/strengthMoves";
import type { DashboardData } from "../types";
import { addDays } from "../utils/calendarDates";
import { todayIso } from "../utils/data";
import {
  VISCERAL_LIMIT,
  VISCERAL_TARGET,
  WEEKLY_DEFICIT_KCAL,
  beerImpact,
  buildFatLoss,
  fatLossSummary,
  type FatLossModel,
} from "../utils/fatLoss";
import { shortDate } from "../utils/format";
import { buildWorkout, maxRounds, workoutMinutes } from "../utils/strengthWorkout";

const BEER_SIZES = [
  { ml: 330, label: "กระป๋องเล็ก 330 ml" },
  { ml: 490, label: "กระป๋องใหญ่ 490 ml" },
  { ml: 620, label: "ขวดใหญ่ 620 ml" },
];
const MAX_BEERS = 14;

const kcal = (value: number) => `${Math.round(value).toLocaleString("en-US")} kcal`;
const isoFromTime = (value: number) => new Date(value).toISOString().slice(0, 10);

function monthYear(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("th-TH-u-ca-gregory", { month: "short", year: "2-digit", timeZone: "UTC" });
}

function etaLabel(weeks: { min: number; max: number }, today: string): string {
  const from = monthYear(addDays(today, weeks.min * 7));
  const to = monthYear(addDays(today, weeks.max * 7));
  return from === to ? `ราว ${from}` : `ราว ${from} – ${to}`;
}

/** ศุกร์ว่างเสมอ และไม่วิ่งติดกันสองวัน ตามกติกาแผนวิ่ง */
const WEEK_PLAN = [
  { day: "จันทร์", main: "พัก", extra: "" },
  { day: "อังคาร", main: "วิ่ง/เดิน 4:1", extra: "Micro A" },
  { day: "พุธ", main: "ชุดลดพุง", extra: "ปั่นจักรยานหรือเดินเร็ว 30 นาที" },
  { day: "พฤหัส", main: "วิ่ง/เดิน 4:1", extra: "Micro B" },
  { day: "ศุกร์", main: "ว่าง", extra: "" },
  { day: "เสาร์", main: "วิ่งยาว", extra: "ชุดลดพุงหลังวิ่ง" },
  { day: "อาทิตย์", main: "ชุดลดพุง", extra: "ปั่นจักรยานหรือเดินเร็ว 30 นาที" },
];

function BellyWorkout({ hrvLow }: { hrvLow: boolean }) {
  const session = sessionsById.get("BELLY")!;
  const [rounds, setRounds] = useState(session.defaultRounds);
  const [playing, setPlaying] = useState(false);
  const minutes = workoutMinutes(buildWorkout(session, rounds));
  return (
    <Panel title="ชุดลดพุง: หน้าท้อง + คาร์ดิโอ" subtitle="ไม่กระโดด ไม่ใช้อุปกรณ์ · เล่นเบาแต่ต่อเนื่อง" className="span-12">
      {hrvLow && <p className="fatloss-alert">วันนี้ HRV ต่ำ พักก่อน ค่อยเริ่มวันที่ค่ากลับมาปกติ</p>}
      <div className="kb-start">
        <div className="kb-pick" role="group" aria-label="จำนวนรอบ">
          {Array.from({ length: maxRounds(session) }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" aria-pressed={n === rounds} onClick={() => setRounds(n)}>
              {n} รอบ
            </button>
          ))}
        </div>
        <button type="button" className="kb-start-button" onClick={() => setPlaying(true)}>
          <Play size={18} /> เริ่มเล่น ~{minutes} นาที
        </button>
      </div>
      <div className="kb-preview">
        {session.items.map((item) => {
          const move = movesByKey.get(item.key)!;
          return (
            <div key={item.key}>
              {move.clip || move.frames ? (
                <MoveMedia move={move} className="fatloss-media" />
              ) : (
                <MoveFigure moveKey={item.key} label={move.name} animate className="fatloss-media" />
              )}
              <strong>{move.name}</strong>
              <span>{item.dose}</span>
              {move.imageNote && <small>{move.imageNote}</small>}
            </div>
          );
        })}
      </div>
      <p className="chart-note">
        สัปดาห์ 1–2 เล่น 2 รอบ · สัปดาห์ 3–4 เล่น 3 รอบ · จากนั้น 4 รอบ · ให้ยังพูดเป็นประโยคสั้นได้ · เจ็บหน้าแข้งหรือหลังล่างให้หยุด
      </p>
      <p className="chart-note fatloss-credit">
        คลิป: <a href="https://www.pexels.com/video/man-sport-athlete-exercise-4110019/" target="_blank" rel="noreferrer">Crunch</a>{" · "}
        <a href="https://www.pexels.com/video/a-man-and-a-woman-exercising-on-the-floor-6740240/" target="_blank" rel="noreferrer">Plank</a> จาก Pexels ·
        ลายเส้น: <a href="https://github.com/everkinetic/data" target="_blank" rel="noreferrer">Everkinetic</a>{" "}
        (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>, ปรับขนาด)
      </p>
      {playing && <WorkoutPlayer session={session} rounds={rounds} onClose={() => setPlaying(false)} />}
    </Panel>
  );
}

function WeekPlan() {
  return (
    <Panel title="วางในสัปดาห์แบบนี้" subtitle="ตัวอย่างตาราง ยังไม่ได้ลงแผนซ้อม" className="span-12">
      <ol className="fatloss-plan">
        {WEEK_PLAN.map((item) => (
          <li key={item.day} className={`${item.main}${item.extra}`.includes("ชุดลดพุง") ? "current" : undefined}>
            <span className="body-target-label">{item.day}</span>
            <strong>{item.main}</strong>
            {item.extra && <small className="body-target-note">+ {item.extra}</small>}
          </li>
        ))}
      </ol>
      <p className="chart-note">
        ในการทดลองกับชาย 16 คน กลุ่มที่วิ่งแล้วต่อด้วยท่าหน้าท้องแบบเบาและต่อเนื่อง ลดไขมันลำตัวมากกว่ากลุ่มที่วิ่งอย่างเดียวราว 0.7 kg ใน 10 สัปดาห์
        แต่ไขมันรวมลดใกล้กัน จึงต้องทำคู่กับคาร์ดิโอและการกิน{" "}
        <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10680576/" target="_blank" rel="noreferrer">
          อ่านงานวิจัย
        </a>
      </p>
    </Panel>
  );
}

function StagePanel({ model, today }: { model: FatLossModel; today: string }) {
  const nextKey = model.stages.find((stage) => !stage.done)?.key;
  return (
    <Panel title="เส้นทาง" subtitle="ลดสัปดาห์ละ 0.3–0.4 kg วัดจากน้ำหนักเฉลี่ย 14 วัน" className="span-12">
      <ol className="fatloss-stages">
        {model.stages.map((stage, index) => (
          <li key={stage.key} className={stage.key === nextKey ? "current" : undefined}>
            <span className="body-target-label">
              {stage.done ? <Check size={14} aria-hidden="true" /> : null}ขั้น {index + 1} · {stage.title}
            </span>
            <strong className="body-target-value">{stage.targetKg.toFixed(1)} kg</strong>
            <ProgressBar value={stage.progressPct} label={stage.done ? "ถึงแล้ว" : `คืบหน้า ${stage.progressPct}%`} />
            {stage.weeks && (
              <small className="body-target-note">
                อีก {stage.weeks.min}–{stage.weeks.max} สัปดาห์ · {etaLabel(stage.weeks, today)}
              </small>
            )}
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function BeerPanel({ runKcal }: { runKcal: number }) {
  const [ml, setMl] = useState(BEER_SIZES[0].ml);
  const [count, setCount] = useState(4);
  const impact = beerImpact(count, ml, runKcal);
  const gaining = impact.kgPerWeek < 0;
  return (
    <Panel title="เบียร์กินเป้าไปเท่าไร" subtitle="ลองเลื่อนดู ยังไม่บันทึกค่า" className="span-12" action={<Beer size={18} aria-hidden="true" />}>
      <div className="sim-layout">
        <div className="sim-controls">
          <div className="sim-control">
            <div className="sim-control-head">
              <label htmlFor="beer-size">ขนาด</label>
            </div>
            <select id="beer-size" className="fatloss-select" value={ml} onChange={(event) => setMl(Number(event.target.value))}>
              {BEER_SIZES.map((size) => (
                <option key={size.ml} value={size.ml}>
                  {size.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sim-control">
            <div className="sim-control-head">
              <label htmlFor="beer-count">จำนวนต่อสัปดาห์</label>
              <strong className="sim-control-val">{count}</strong>
            </div>
            <input
              id="beer-count"
              className="sim-range"
              type="range"
              min={0}
              max={MAX_BEERS}
              value={count}
              onChange={(event) => setCount(Number(event.target.value))}
            />
            <div className="sim-scale-labels">
              <span>0</span>
              <span>{MAX_BEERS}</span>
            </div>
          </div>
        </div>
        <div className="sim-results-grid" aria-live="polite">
          <div className="sim-result-card primary">
            <span className="sim-result-label">กินโควตาที่ตั้งใจตัด</span>
            <strong className="sim-result-value">{impact.deficitPct}%</strong>
            <small className="sim-result-note">
              {kcal(impact.kcal)} จาก {kcal(WEEKLY_DEFICIT_KCAL)}/สัปดาห์
            </small>
          </div>
          <div className="sim-result-card">
            <span className="sim-result-label">เท่ากับวิ่ง</span>
            <strong className="sim-result-value">{impact.runs} ครั้ง</strong>
            <small className="sim-result-note">ช่วงนี้วิ่งรอบละราว {kcal(runKcal)}</small>
          </div>
          <div className="sim-result-card">
            <span className="sim-result-label">{gaining ? "น้ำหนักจะขึ้น" : "ยังลดได้"}</span>
            <strong className="sim-result-value">{Math.abs(impact.kgPerWeek).toFixed(2)} kg/สัปดาห์</strong>
            <small className="sim-result-note">ถ้ามื้ออื่นกินตามเป้าทุกวัน</small>
          </div>
        </div>
      </div>
      <p className="chart-note">คิดจากเบียร์ราว 5% ที่ 43 kcal ต่อ 100 ml ยังไม่รวมกับแกล้ม · ดื่มแล้วไม่ต้องวิ่งชดเชย ให้กลับมากินตามเป้าในวันถัดไป</p>
    </Panel>
  );
}

function TrendPanel({
  title,
  subtitle,
  points,
  goal,
  goalLabel,
  color,
  unit,
  domain,
  digits,
}: {
  title: string;
  subtitle: string;
  points: { t: number; value: number }[];
  goal: number | null;
  goalLabel: string;
  color: string;
  unit: string;
  domain: [number, number];
  digits: number;
}) {
  const ticks = Array.from({ length: domain[1] - domain[0] + 1 }, (_, i) => domain[0] + i);
  return (
    <Panel title={title} subtitle={subtitle} className="span-6">
      {points.length < 2 ? (
        <p className="chart-note">ต้องชั่งอย่างน้อย 2 ครั้งจึงจะเห็นเส้น</p>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={points} margin={{ top: 14, right: 14, bottom: 0, left: -20 }}>
            <CartesianGrid {...chartGrid} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={(value) => shortDate(isoFromTime(Number(value)))}
              minTickGap={36}
              {...chartAxis}
            />
            <YAxis domain={domain} ticks={ticks} interval={0} {...chartAxis} />
            <ChartTooltip
              labelFormatter={(value) => shortDate(isoFromTime(Number(value)))}
              formatter={(value) => [`${Number(value).toFixed(digits)}${unit}`, title]}
            />
            {goal != null && (
              <ReferenceLine
                y={goal}
                stroke={chartColors.muted}
                strokeDasharray="4 4"
                label={{ value: goalLabel, position: "insideBottomRight", fontSize: 11, fill: chartColors.ink }}
              />
            )}
            <Line dataKey="value" name={title} stroke={color} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </Panel>
  );
}

export function FatLoss({ data }: { data: DashboardData }) {
  const today = todayIso();
  const model = useMemo(() => buildFatLoss(data, today), [data, today]);
  const toPoints = (key: "visceral_fat_level" | "body_fat_mass_kg") =>
    model.rows
      .filter((row) => row[key] != null)
      .map((row) => ({ t: Date.parse(`${row.measured_date}T00:00:00Z`), value: Number(row[key]) }));
  const hrvLowToday = data.daily.some(
    (day) => day.log_date === today && (day.tags ?? []).some((tag) => tag.replace(/^#/, "") === "hrv-low"),
  );
  const fat = toPoints("body_fat_mass_kg");
  const fatGoal = model.baseline.fatKg == null ? null : Number(model.baseline.fatKg.toFixed(1));
  const fatValues = [...fat.map((point) => point.value), ...(fatGoal == null ? [] : [fatGoal])];

  return (
    <div className="page-stack">
      <PageSummary summary={fatLossSummary(model)} />

      <div className="content-grid">
        <BellyWorkout hrvLow={hrvLowToday} />
        <WeekPlan />

        <Panel title="สัปดาห์นี้" subtitle="จันทร์–อาทิตย์" className="span-12">
          <div className="fatloss-week">
            {model.week.map((habit) => {
              const hit = habit.done >= habit.target;
              return (
                <div key={habit.key} className={`habit-chip-card ${hit ? "good" : ""}`}>
                  <span className="habit-chip-label">
                    {hit && <Check size={14} aria-hidden="true" />}
                    {habit.label}
                  </span>
                  <strong className="habit-chip-value">
                    {habit.done}/{habit.target} {habit.unit}
                  </strong>
                  <ProgressBar value={(habit.done / habit.target) * 100} />
                </div>
              );
            })}
          </div>
        </Panel>

        <BeerPanel runKcal={model.runKcal} />

        <Panel title="กินเท่าไรในวันแบบไหน" subtitle="คิดจากผลชั่งและการวิ่งล่าสุด" className="span-12">
          <div className="body-targets-grid">
            <div className="body-target-tile">
              <span className="body-target-label">วันพัก</span>
              <strong className="body-target-value">{kcal(model.intake.rest)}</strong>
              <small className="body-target-note">ตัด 375 kcal จากที่ใช้</small>
            </div>
            <div className="body-target-tile">
              <span className="body-target-label">วันวิ่งเบา</span>
              <strong className="body-target-value">{kcal(model.intake.run)}</strong>
              <small className="body-target-note">ตัด 375 kcal เท่ากัน บวกที่เผาจากวิ่ง</small>
            </div>
            <div className="body-target-tile highlight-accent">
              <span className="body-target-label">วันวิ่งยาวหรือวิ่งหนัก</span>
              <strong className="body-target-value">{kcal(model.intake.long)} ขึ้นไป</strong>
              <small className="body-target-note">ไม่ตัดแคลอรี · วิ่งนานกว่าปกติให้กินเพิ่มตามนั้น</small>
            </div>
            <div className="body-target-tile">
              <span className="body-target-label">โปรตีนทุกวัน</span>
              <strong className="body-target-value">{model.intake.proteinG == null ? "-" : `${model.intake.proteinG} g`}</strong>
              <small className="body-target-note">รักษากล้ามเนื้อระหว่างลดไขมัน</small>
            </div>
          </div>
        </Panel>

        <TrendPanel
          title="ไขมันช่องท้อง"
          subtitle={`ตัวแทนของพุงที่ดีกว่าน้ำหนัก · ควรต่ำกว่า ${VISCERAL_LIMIT}`}
          points={toPoints("visceral_fat_level")}
          goal={VISCERAL_TARGET}
          goalLabel={`เป้า ${VISCERAL_TARGET}`}
          color={chartColors.accent}
          unit=""
          domain={[6, 12]}
          digits={0}
        />
        <TrendPanel
          title="มวลไขมัน"
          subtitle="เครื่องชั่งที่บ้านเท่านั้น หน่วย kg"
          points={fat}
          goal={fatGoal}
          goalLabel={`ช่วงเริ่มชั่ง ${fatGoal ?? ""}`}
          color={chartColors.primary}
          unit=" kg"
          domain={fatValues.length ? [Math.floor(Math.min(...fatValues) - 1), Math.ceil(Math.max(...fatValues) + 1)] : [0, 1]}
          digits={1}
        />

        {model.stages.length > 0 && <StagePanel model={model} today={today} />}

        <Panel title="เมื่อไรต้องผ่อน" subtitle="ลดไขมันได้ แต่ต้องไม่แลกกับการวิ่งและการฟื้นของขา" className="span-12">
          <div className="fatloss-guards">
            {model.guardrails.map((guard) => (
              <div key={guard.key}>
                <span className="body-target-label">{guard.label}</span>
                <span className={`metric-trend ${guard.tone}`}>{guard.value}</span>
                <small className="body-target-note">{guard.note}</small>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
