import { useState } from "react";
import { CalendarCheck, CircleCheck, Dumbbell, Flame, Play, ShieldCheck, TriangleAlert } from "lucide-react";
import { Bar, CartesianGrid, ComposedChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { ChartTooltip, chartAxis, chartColors, chartGrid, chartMargin } from "../components/ChartKit";
import { MoveFigure } from "../components/MoveFigure";
import { MoveMedia } from "../components/MoveMedia";
import { MetricCard } from "../components/MetricCard";
import { PageSummary } from "../components/PageSummary";
import { Panel } from "../components/Panel";
import { TaperBanner } from "../components/TaperBanner";
import { WorkoutPlayer } from "../components/WorkoutPlayer";
import {
  MOVE_GROUP_LABEL,
  movesByKey,
  roundsFromText,
  sessionIdFromText,
  sessionsById,
  strengthMoves,
  strengthSessions,
  type MoveGroup,
  type SessionId,
  type StrengthMove,
} from "../data/strengthMoves";
import type { DashboardData } from "../types";
import { todayIso } from "../utils/calendarDates";
import { buildTrainingContext } from "../utils/context";
import { blockWeek, strengthAdherenceCheck, strengthPlanToday, strengthSummary, strengthWeekBuckets } from "../utils/strength";
import { buildWorkout, maxRounds, workoutMinutes } from "../utils/strengthWorkout";
import { strengthPanelSummary } from "../utils/summary";

const GROUPS: MoveGroup[] = ["core", "push", "pull", "posterior", "progression"];

const BLOCK = { start: "2026-12-29", end: "2027-02-21" };
const BLOCK_ROWS = [
  { weeks: [1, 2], label: "W1–2", strength: "2 เซต · RPE 4–5", cardio: "15 นาที · RPE 3" },
  { weeks: [3, 4], label: "W3–4", strength: "2 เซต · RPE 5–6 / W4 ลดโหลด", cardio: "20 นาที · RPE 3–4" },
  { weeks: [5, 6], label: "W5–6", strength: "3 เซต · RPE 5–6", cardio: "25 นาที · RPE 3–4" },
  { weeks: [7], label: "W7", strength: "3 เซต · RPE 6–7", cardio: "25–30 นาที · RPE 3–4" },
  { weeks: [8], label: "W8", strength: "2 เซต · RPE 4–5", cardio: "20–25 นาที · RPE 3" },
];

const sessionsOf = (key: string) =>
  strengthSessions
    .filter((s) => s.items.some((item) => item.key === key))
    .map((s) => s.short)
    .join(" · ") || "ท่าเสริม (ยังไม่อยู่ใน session ไหน)";

function MoveButton({ move, className, animate, onOpen }: { move: StrengthMove; className: string; animate?: boolean; onOpen: (move: StrengthMove) => void }) {
  return (
    <button type="button" className={className} onClick={() => onOpen(move)} aria-label={`ขยายภาพท่า ${move.name}`}>
      <MoveFigure moveKey={move.key} label={move.name} animate={animate} />
    </button>
  );
}

export function Strength({ data }: { data: DashboardData }) {
  // Strength clearance แยกจาก Running clearance: ใช้ tag ที่ลงวันที่และเทียบกับอาการล่าสุด
  // หากมีอาการใหม่หลังวัน clearance หรือไม่มีข้อมูล clearance ให้ล็อกท่าที่ลงโหลดขาไว้
  const rightShin = data.injuries.find((injury) => injury.injury_slug === "right-shin");
  const strengthClearanceTag = rightShin?.tags?.find((tag) => /^#strength-cleared-\d{4}-\d{2}-\d{2}$/.test(tag));
  const strengthClearanceDate = strengthClearanceTag?.replace("#strength-cleared-", "") ?? null;
  const strengthCleared =
    rightShin?.status === "CLOSED" ||
    Boolean(strengthClearanceDate && (!rightShin?.last_symptom_date || rightShin.last_symptom_date <= strengthClearanceDate));
  const shinOpen = !strengthCleared;
  const [safeOnly, setSafeOnly] = useState(true);
  const [zoom, setZoom] = useState<StrengthMove | null>(null);
  const [picked, setPicked] = useState<SessionId | null>(null);
  const [roundsPick, setRoundsPick] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  // กติกาแผน: ช่วง taper งดเวททั้งหมด — ตรวจจาก training_phases อัตโนมัติ
  const ctx = buildTrainingContext(data);
  const isTaper = /taper/i.test(ctx.phase?.phase_name ?? "");

  const list = shinOpen && safeOnly
    ? strengthMoves.filter((m) => m.group === "core" || m.group === "push" || m.group === "pull")
    : strengthMoves;

  // strength_plan คือแผนจริงที่ sync มาจาก running-results ส่วนตาราง Session A-E
  // ข้างล่างเป็นคลังท่าแบบ static (mirror ของ rules/kettlebell-core-strength.md)
  const today = todayIso();
  const summary = strengthSummary(data.strengthPlan, today);
  const weekBars = strengthWeekBuckets(data.strengthPlan, today, 8);
  const adherence = strengthAdherenceCheck(weekBars);
  const weekRatio = summary.weekPlanned > 0 ? summary.weekDone / summary.weekPlanned : null;
  // highlight เฉพาะเมื่อวันนี้มีแผนที่ต้องเล่น — วันอื่นหน้าแสดงแบบปกติทั้งหมด
  const todayPlan = strengthPlanToday(data.strengthPlan, today);
  const planRow = todayPlan ?? summary.nextSession;
  // ชื่อชุดอยู่ในคอลัมน์ประเภท ส่วนแถวเก่าเก็บไว้ในหมายเหตุ ("Session D — ...")
  const planSessionId = sessionIdFromText(planRow?.session_type, planRow?.notes);
  const todaySessionId = todayPlan ? planSessionId : null;
  const currentWeek = todayPlan ? blockWeek(today, BLOCK.start, BLOCK.end) : null;
  // เปิดหน้ามาให้พร้อมเล่นชุดของแผนวันนี้หรือรอบถัดไป ถ้าไม่มีแผนใช้ Micro A
  const session = sessionsById.get(picked ?? planSessionId ?? "MA")!;
  const requiresLegClearance = (candidate: (typeof strengthSessions)[number]) =>
    [...candidate.items, ...(candidate.finisher?.items ?? [])].some((item) => {
      const move = movesByKey.get(item.key);
      return move?.group === "posterior" || move?.group === "progression";
    });
  const workoutBlocked = shinOpen && requiresLegClearance(session);
  const plannedRounds = session.id === planSessionId ? roundsFromText(planRow?.notes) : null;
  const rounds = Math.min(roundsPick ?? plannedRounds ?? session.defaultRounds, maxRounds(session));
  const minutes = workoutMinutes(buildWorkout(session, rounds));
  const pick = (id: SessionId) => {
    setPicked(id);
    setRoundsPick(null);
  };
  const usesBell = [...session.items, ...(session.finisher?.items ?? [])].some((item) => item.key.startsWith("kb-"));
  const pageSummary = strengthPanelSummary({
    weekDone: summary.weekDone,
    weekPlanned: summary.weekPlanned,
    streakWeeks: summary.streakWeeks,
    monthDone: summary.monthDone,
    nextDate: summary.nextSession?.plan_date ?? null,
    isTaper,
  });

  return (
    <section className="page-stack">
      {isTaper && <TaperBanner phaseName={ctx.phase?.phase_name ?? ""} />}

      <Panel title="Pre-Running Strength · 8 สัปดาห์" subtitle="29 ธ.ค. 2026 – 21 ก.พ. 2027 · Strength 3 วัน + Low-impact Cardio 2 วัน">
        <div className="metric-grid">
          <MetricCard label="Strength" value="3 วัน/สัปดาห์" detail="Session C · D · E" icon={Dumbbell} />
          <MetricCard label="Cardio" value="2 วัน/สัปดาห์" detail="จักรยานอยู่กับที่หรือว่ายน้ำ" icon={Flame} />
          <MetricCard label="Core" value="2 วัน/สัปดาห์" detail="เบา ๆ หลัง Strength ตามความสด" icon={ShieldCheck} />
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.84rem" }}>
            <thead><tr><th style={{ textAlign: "left", padding: 8 }}>ช่วง</th><th style={{ textAlign: "left", padding: 8 }}>Strength</th><th style={{ textAlign: "left", padding: 8 }}>Cardio (พุธ + อาทิตย์)</th></tr></thead>
            <tbody>
              {BLOCK_ROWS.map((row) => {
                const isCurrent = currentWeek != null && row.weeks.includes(currentWeek);
                return (
                  <tr key={row.label} className={isCurrent ? "kb-week-now" : undefined}>
                    <td style={{ padding: 8 }}>{row.label}{isCurrent && " · ตอนนี้"}</td>
                    <td style={{ padding: 8 }}>{row.strength}</td>
                    <td style={{ padding: 8 }}>{row.cardio}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="chart-note">Core เสริม: Dead Bug 8–10 ครั้ง/ข้าง · Reverse Crunch 10 ครั้ง · Side Plank 15–20 วินาที/ข้าง × 2 รอบ สัปดาห์ละ 2 ครั้ง โดย Session C/D/E มี Core อยู่แล้ว จึงไม่ต้องฝืนเพิ่มเมื่อเริ่มล้า</p>
        <p className="chart-note">Cardio เลือกจักรยานอยู่กับที่หรือว่ายน้ำเป็นหลัก · งดวิ่ง, strides, กระโดด และ HIIT ตลอดบล็อกนี้</p>
      </Panel>

      {shinOpen && (
        <Panel title="Safety Gate — Strength clearance ยังไม่ผ่าน" className="warn">
          <p style={{ margin: 0, lineHeight: 1.7 }}>ท่าที่ลงโหลดขา/สะโพกถูกล็อกไว้จนกว่าจะมี tag clearance ที่ลงวันที่ และไม่มีอาการหน้าแข้งใหม่หลังวันอนุญาต การกรองคลังท่าไม่ใช่การอนุญาตให้เริ่ม workout</p>
        </Panel>
      )}

      <Panel
        title="เล่นตามภาพ"
        subtitle={
          session.id === todaySessionId
            ? `📌 แผนวันนี้ ${today.slice(5)} · ${session.title}`
            : session.id === planSessionId
              ? `แผนรอบถัดไป ${planRow?.plan_date.slice(5)} · ${session.title}`
              : session.title
        }
        className={session.id === todaySessionId ? "kb-today" : ""}
      >
        <div className="kb-pick" role="group" aria-label="เลือกชุด">
          {strengthSessions.map((item) => (
            <button key={item.id} type="button" aria-pressed={item.id === session.id} disabled={shinOpen && (Boolean(item.suspended) || requiresLegClearance(item))} onClick={() => pick(item.id)}>
              {item.id === todaySessionId ? "📌 " : ""}{item.short}{shinOpen && item.suspended ? " (งด)" : ""}
            </button>
          ))}
        </div>
        <div className="kb-start">
          <div className="kb-pick" role="group" aria-label={session.mode === "circuit" ? "จำนวนรอบ" : "จำนวนเซตสูงสุดต่อท่า"}>
            {Array.from({ length: maxRounds(session) }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" aria-pressed={n === rounds} onClick={() => setRoundsPick(n)}>
                {n} {session.mode === "circuit" ? "รอบ" : "เซต"}
              </button>
            ))}
          </div>
          <button type="button" className="kb-start-button" disabled={workoutBlocked} onClick={() => setPlaying(true)}>
            <Play size={18} /> เริ่มเล่น ~{minutes} นาที
          </button>
        </div>
        {workoutBlocked && (
          <p className="chart-note" role="alert" style={{ color: "#9d1c37", fontWeight: 700 }}>
            <ShieldCheck size={14} style={{ verticalAlign: "-2px" }} /> Safety Gate: ชุดนี้มีท่าลงโหลดขา/สะโพก จึงเริ่มไม่ได้จนกว่าจะมี Strength clearance ที่ยังไม่ถูกอาการใหม่ทับ
          </p>
        )}
        <div className="kb-preview">
          {session.items.map((item) => {
            const move = movesByKey.get(item.key);
            return move && (
              <div key={item.key}>
                <MoveButton move={move} className="kb-preview-fig" animate onOpen={setZoom} />
                <strong>{move.name}</strong>
                <span>{item.dose}</span>
              </div>
            );
          })}
        </div>
        <p className="chart-note">
          {usesBell ? "เตรียม KB 8kg" : "ชุดนี้ไม่ใช้ KB"} · หุ่นทำไปพร้อมกัน นับครั้งและจับเวลาพักให้ · เป้าใช้ค่าต่ำสุดของช่วงในแผน
        </p>
      </Panel>
      {playing && <WorkoutPlayer session={session} rounds={rounds} onClose={() => setPlaying(false)} />}

      {data.strengthPlan.length > 0 && (
        <>
          <PageSummary summary={pageSummary} />
          {!isTaper && adherence.needsDownsize && (
            <Panel title="💡 แนะนำลดขนาดแผน (Adherence Reality Check)" className="warn">
              <p style={{ margin: 0, lineHeight: 1.7 }}>
                ช่วง {adherence.weeksChecked} สัปดาห์ล่าสุดที่มีแผน ทำจริงได้{" "}
                <strong>
                  {adherence.done}/{adherence.planned} เซสชัน ({adherence.adherencePct}%)
                </strong>{" "}
                — เมื่อความสม่ำเสมอต่ำกว่า 25% ต่อเนื่อง แปลว่าแผนแยกวันอาจมี friction สูงเกินชีวิตจริง
                ลองลดเป็น <strong>Full-body strength 15–20 นาที × 2 วัน</strong>{" "}
                (ลดจำนวนเซตของ Session C/D/E และคง RPE 4–5) แล้วจดต่อท้าย run log จะทำได้จริงมากกว่า
              </p>
            </Panel>
          )}
          <div className="metric-grid">
            <MetricCard
              label="สัปดาห์นี้ทำแล้ว"
              value={`${summary.weekDone}/${summary.weekPlanned}`}
              detail={summary.weekPlanned === 0 ? "สัปดาห์นี้ไม่มีแผนเวท" : weekRatio === 1 ? "ครบตามแผนแล้ว" : "ยังเหลืออยู่"}
              icon={CircleCheck}
              tone={summary.weekPlanned === 0 ? "neutral" : weekRatio === 1 ? "good" : weekRatio != null && weekRatio >= 0.5 ? "warn" : "hot"}
            />
            <MetricCard
              label="streak สัปดาห์ที่ทำครบ"
              value={`${summary.streakWeeks} สัปดาห์`}
              detail="นับต่อเนื่องย้อนหลัง — สัปดาห์นี้ที่ยังไม่จบไม่ตัด streak"
              icon={Flame}
              tone={summary.streakWeeks >= 3 ? "good" : summary.streakWeeks > 0 ? "warn" : "neutral"}
            />
            <MetricCard
              label="เซสชันสะสมเดือนนี้"
              value={String(summary.monthDone)}
              detail={`เดือน ${today.slice(0, 7)} · นับเฉพาะที่ทำจริง`}
              icon={Dumbbell}
            />
            <MetricCard
              label="วันถัดไปที่วางแผนไว้"
              value={summary.nextSession ? summary.nextSession.plan_date.slice(5) : "-"}
              detail={summary.nextSession?.session_type ?? (summary.nextSession ? "ไม่ระบุประเภท" : "ยังไม่มีแผนข้างหน้า")}
              icon={CalendarCheck}
            />
          </div>

          <Panel
            title="ทำตามแผนไหม — 8 สัปดาห์ย้อนหลัง"
            subtitle="แท่งซ้าย = วางแผนไว้ · แท่งขวา = ทำจริง (group ตามวันที่ในแผนเป็น ISO week)"
          >
            <ResponsiveContainer width="100%" height={220}>
              <ComposedChart data={weekBars} margin={chartMargin}>
                <CartesianGrid {...chartGrid} />
                <XAxis dataKey="label" {...chartAxis} />
                <YAxis allowDecimals={false} {...chartAxis} />
                <ChartTooltip />
                <Bar dataKey="planned" fill={chartColors.grid} radius={[6, 6, 0, 0]} name="วางแผน" />
                <Bar dataKey="done" fill={chartColors.primary} radius={[6, 6, 0, 0]} name="ทำจริง" />
              </ComposedChart>
            </ResponsiveContainer>
            <div className="signal-list">
              {[...weekBars].reverse().slice(0, 4).map((week) => (
                <div key={week.isoWeek}>
                  <Dumbbell size={16} />
                  <span>{week.isoWeek}</span>
                  <strong>
                    <span className="metric-trend good">ทำแล้ว {week.done}</span>
                    {week.skipped > 0 && <span className="metric-trend hot" style={{ marginLeft: 6 }}>ข้าม {week.skipped}</span>}
                    {week.planned - week.done - week.skipped > 0 && (
                      <span className="metric-trend neutral" style={{ marginLeft: 6 }}>
                        ค้าง {week.planned - week.done - week.skipped}
                      </span>
                    )}
                  </strong>
                </div>
              ))}
            </div>
            <p className="chart-note">
              สัปดาห์ที่ไม่มีแผนเลยจะขึ้นเป็นแท่งศูนย์ — ช่องว่างตรงนั้นคือข้อมูล ไม่ใช่ข้อมูลหาย
            </p>
          </Panel>
        </>
      )}

      {zoom && (
        <div className="kb-lightbox" role="dialog" aria-label={zoom.name} onClick={() => setZoom(null)}>
          <div className="kb-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <button className="kb-lightbox-close" onClick={() => setZoom(null)} aria-label="ปิด" type="button">✕</button>
            <MoveFigure moveKey={zoom.key} label={zoom.name} animate className="kb-lightbox-gif" />
            <strong className="kb-lightbox-name">{zoom.name}</strong>
            <span className="kb-lightbox-cue">{zoom.cue}</span>
            {(zoom.clip || zoom.frames) && (
              <>
                <MoveMedia move={zoom} className="kb-lightbox-photo" />
                <span className="kb-lightbox-cue">{zoom.imageNote ?? "ภาพประกอบ"}</span>
              </>
            )}
          </div>
        </div>
      )}
      <Panel
        title="คลังท่าทั้งหมด"
        subtitle="ท่าทั้งหมดตาม rules/kettlebell-core-strength.md · ภาพถือ KB 8kg ครบทุกท่า · กดภาพเพื่อดูใหญ่และดูภาพประกอบ"
      >
        {shinOpen && (
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, cursor: "pointer" }}>
            <input type="checkbox" checked={safeOnly} onChange={(e) => setSafeOnly(e.target.checked)} />
            แสดงเฉพาะท่าท่อนบนและ Core (ยังไม่มี Strength clearance)
          </label>
        )}
        <p className="chart-note fatloss-credit">
          คลิป: <a href="https://www.pexels.com/license/" target="_blank" rel="noreferrer">Pexels</a> · ลายเส้น:{" "}
          <a href="https://github.com/everkinetic/data" target="_blank" rel="noreferrer">Everkinetic</a>{" "}
          (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>, ปรับขนาด)
        </p>
        <p className="chart-note" style={{ marginTop: 8 }}>
          {shinOpen
            ? "🩹 ยังไม่มี Strength clearance ที่ยืนยันได้: เลือกได้เฉพาะท่าท่อนบน/Core และ Safety Gate จะบล็อก session ที่มีท่าลงโหลดขา"
            : "มี Strength clearance ตามที่บันทึกไว้ · เริ่มโหลดเบาและเพิ่มทีละตัวแปร · หากหน้าแข้งกลับมาตึง/เจ็บให้หยุดทันที · Running และ Max HR test ยังถูกพักไว้"}
        </p>
      </Panel>

      {/* ตารางท่าราย Session ตามแผนจริง */}
      <div className="content-grid">
        {strengthSessions.map((session) => {
          const isToday = session.id === todaySessionId;
          const todayLabel = shinOpen && requiresLegClearance(session) ? "📌 แผนวันนี้ (ติด Safety Gate ยังเริ่มไม่ได้)" : "📌 แผนวันนี้";
          return (
            <Panel
              key={session.id}
              title={session.title}
              subtitle={isToday ? `${todayLabel} · ${session.format}` : session.format}
              className={isToday ? "span-6 kb-today" : "span-6"}
            >
              {shinOpen && session.suspended && (
                <p className="chart-note" style={{ color: "#9d1c37", fontWeight: 700 }}>
                  <TriangleAlert size={13} style={{ verticalAlign: "-2px" }} /> {session.suspended}
                </p>
              )}
              <div className="kb-day">
                {session.items.map((item, i) => {
                  const move = movesByKey.get(item.key);
                  if (!move) return null;
                  return (
                    <div className="kb-day-row" key={`${item.key}-${i}`}>
                      <MoveButton move={move} className="kb-day-thumb" onOpen={setZoom} />
                      <span className="kb-day-name">
                        {move.name}
                        {shinOpen && !move.shinSafe && <TriangleAlert size={12} style={{ marginLeft: 4, verticalAlign: "-1px", color: "#9d1c37" }} />}
                      </span>
                      <strong className="kb-day-sets">{item.dose}</strong>
                    </div>
                  );
                })}
              </div>
              {session.finisher && <p className="chart-note">{session.finisher.note}</p>}
            </Panel>
          );
        })}
      </div>

      {/* คลังท่าทั้งหมด */}
      {GROUPS.map((g) => {
        const items = list.filter((m) => m.group === g);
        if (!items.length) return null;
        return (
          <Panel key={g} title={`Exercise library · ${MOVE_GROUP_LABEL[g]}`} subtitle={`${items.length} ท่า`}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 14 }}>
              {items.map((move) => (
                <div key={move.key} className="kb-card">
                  <MoveButton move={move} className="kb-gif" animate onOpen={setZoom} />
                  <div className="kb-card-body">
                    <div className="kb-card-head">
                      <strong>{move.name}</strong>
                      {move.shinSafe ? (
                        <span className="kb-badge good"><ShieldCheck size={12} /> safe</span>
                      ) : (
                        <span className="kb-badge hot"><TriangleAlert size={12} /> {shinOpen ? "เลี่ยง" : "เริ่มเบา"}</span>
                      )}
                    </div>
                    <span className="kb-target">{move.target}</span>
                    <span className="kb-note">{move.cue}</span>
                    {shinOpen && move.warn && <span className="kb-note" style={{ color: "#9d1c37" }}>⚠️ {move.warn}</span>}
                    <span className="kb-note">อยู่ใน: {sessionsOf(move.key)}</span>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        );
      })}
    </section>
  );
}
