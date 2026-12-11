import { Activity, Clock3, Gauge, HeartPulse } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { ChartGradientDefs, ChartTooltip, chartAxis, chartColors, chartGrid, chartMargin } from "../components/ChartKit";
import { MetricCard } from "../components/MetricCard";
import { PageSummary } from "../components/PageSummary";
import { Panel } from "../components/Panel";
import type { DashboardData } from "../types";
import { average, latest } from "../utils/data";
import { criteriaFor, resolveProfile } from "../utils/evaluate";
import { buildEfTrend } from "../utils/efTrend";
import { pace, paceMinutes, percent, sessionLabel, shortDate } from "../utils/format";
import { classifySession } from "../utils/session";
import { zone2Summary } from "../utils/summary";
import { thaiText } from "../utils/thaiText";

const TARGET_ZONE2_PACE_MIN = 7;
const TARGET_CADENCE_MIN = 168;
const TARGET_CADENCE_MAX = 172;

export function Zone2({ data }: { data: DashboardData }) {
  // เกณฑ์ easy + โปรไฟล์ HR จาก db (sync จาก rules/ + zones.md) — fallback ค่า default ใน engine
  const easy = criteriaFor("easy", data.criteria);
  const z2Min = easy?.z2_min_percent ?? 85;
  const driftMax = easy?.drift_max_bpm ?? 5;
  const profile = resolveProfile(data.profile);
  // Zone 2 dashboard intentionally uses only the sessions where aerobic work
  // is the primary objective. Recovery/strides/quality runs can contain Z2
  // minutes, but mixing them here makes the trend answer a different question.
  const zone2Runs = data.runs.filter((run) => {
    const kind = classifySession(run.session_type);
    return kind === "easy" || kind === "long";
  });
  const rows = zone2Runs
    .filter((run) => run.z2_percent != null || run.pace_sec_per_km != null || run.drift_bpm != null)
    .slice(-20)
    .map((run) => ({
      date: shortDate(run.run_date),
      z2: run.z2_percent ?? null,
      pace: paceMinutes(run.pace_sec_per_km),
      drift: run.drift_bpm ?? null,
      decoupling: run.decoupling_percent ?? null,
    }));
  const latestRun = latest(zone2Runs, "run_date");
  const avgDrift = average(zone2Runs.map((run) => run.drift_bpm));
  const avgZ2 = average(zone2Runs.map((run) => run.z2_percent));
  const paceValues = rows.map((row) => row.pace).filter((value): value is number => value != null);
  const paceDomainValues = [...paceValues, TARGET_ZONE2_PACE_MIN];
  const paceDomain =
    paceDomainValues.length > 0
      ? [Math.max(0, Math.floor(Math.min(...paceDomainValues) - 0.5)), Math.ceil(Math.max(...paceDomainValues) + 0.5)]
      : [TARGET_ZONE2_PACE_MIN - 1, TARGET_ZONE2_PACE_MIN + 1];
  const driftTone: "neutral" | "good" | "warn" | "hot" =
    avgDrift == null ? "neutral" : avgDrift <= driftMax ? "good" : avgDrift <= driftMax + 3 ? "warn" : "hot";

  const efTrend = buildEfTrend(data.runs);

  const cadenceRows = zone2Runs
    .filter((run) => run.cadence_spm != null)
    .slice(-20)
    .map((run) => ({
      date: shortDate(run.run_date),
      cadence: run.cadence_spm,
      gct: run.gct_ms,
      stride: run.stride_cm,
    }));
  const avgCadence = average(zone2Runs.map((run) => run.cadence_spm));
  const latestCadence = latestRun?.cadence_spm ?? null;
  const cadenceTone: "neutral" | "good" | "warn" | "hot" =
    latestCadence == null ? "neutral" :
    latestCadence >= TARGET_CADENCE_MIN ? "good" :
    latestCadence >= 165 ? "warn" : "hot";

  const summary = zone2Summary({
    sampleSize: zone2Runs.length,
    avgZ2,
    avgDrift,
    latestZ2: latestRun?.z2_percent ?? null,
    z2Min,
    driftMax,
    latestCadence,
    cadenceMin: TARGET_CADENCE_MIN,
  });

  return (
    <section className="page-stack">
      <PageSummary summary={summary} />
      <div className="metric-grid">
        <MetricCard label="เป้าหมายระยะยาว" value="7:00/km" detail="เพซโซน 2" icon={Gauge} tone="hot" />
        <MetricCard
          label="HR easy เป้า"
          value={profile.easy_hr_min != null && profile.easy_hr_max != null ? `${profile.easy_hr_min}–${profile.easy_hr_max}` : "-"}
          detail={`เพดาน ${profile.easy_hr_ceiling ?? "-"} bpm · sweet spot ${profile.sweet_spot_min ?? "-"}–${profile.sweet_spot_max ?? "-"}`}
          icon={HeartPulse}
        />
        <MetricCard label="Z2 ล่าสุด" value={percent(latestRun?.z2_percent)} detail={latestRun?.run_date} icon={HeartPulse} tone={latestRun?.z2_percent != null && latestRun.z2_percent >= z2Min ? "good" : "neutral"} />
        <MetricCard label="เพซล่าสุด" value={pace(latestRun?.pace_sec_per_km)} detail={latestRun?.session_type ? sessionLabel(latestRun.session_type) : undefined} icon={Clock3} />
        <MetricCard label="การไหลเฉลี่ย" value={avgDrift == null ? "-" : `${avgDrift.toFixed(1)} bpm`} detail={`เป้าหมาย ≤ ${driftMax} bpm · Z2 เฉลี่ย ${avgZ2 == null ? "-" : percent(avgZ2)}`} icon={Activity} tone={driftTone} />
        <MetricCard
          label="Cadence ล่าสุด"
          value={latestCadence == null ? "-" : `${latestCadence.toFixed(0)} spm`}
          detail={`เป้า ${TARGET_CADENCE_MIN}–${TARGET_CADENCE_MAX} · เฉลี่ย ${avgCadence == null ? "-" : avgCadence.toFixed(0)} spm`}
          icon={Activity}
          tone={cadenceTone}
        />
      </div>

      <div className="content-grid">
        <Panel title="Z2 stability" subtitle="เฉพาะ Easy + Long run · Z2 %, การไหลของหัวใจ และการหลุดแอโรบิก — เส้นประคือเป้าหมาย" className="span-12">
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={rows} margin={chartMargin}>
              <CartesianGrid {...chartGrid} />
              <XAxis dataKey="date" {...chartAxis} />
              <YAxis {...chartAxis} />
              <ChartTooltip />
              <ReferenceLine y={z2Min} stroke={chartColors.primary} strokeDasharray="6 6" label={{ value: `Z2 ${z2Min}%`, position: "insideTopLeft", fontSize: 11, fill: chartColors.primary }} />
              <ReferenceLine y={driftMax} stroke={chartColors.accent} strokeDasharray="6 6" label={{ value: `ไหล ${driftMax}`, position: "insideBottomLeft", fontSize: 11, fill: chartColors.accent }} />
              <Line dataKey="z2" stroke={chartColors.primary} strokeWidth={3} dot={{ r: 3, fill: chartColors.primary, strokeWidth: 0 }} activeDot={{ r: 6, strokeWidth: 0 }} name="Z2 %" />
              <Line dataKey="drift" stroke={chartColors.accent} strokeWidth={2.5} dot={false} name="การไหล bpm" />
              <Line dataKey="decoupling" stroke={chartColors.brown} strokeWidth={2.5} strokeDasharray="4 5" dot={false} name="หลุดแอโรบิก %" />
            </LineChart>
          </ResponsiveContainer>
        </Panel>

        <Panel
          title="⚡ Aerobic efficiency (EF) trend"
          subtitle="(1000 / pace) ÷ HR × 100 · เส้นทึบคือค่าเฉลี่ย 4 ครั้งล่าสุด — ยิ่งสูงแปลว่าวิ่งเร็วขึ้นที่ชีพจรเดิม"
          className="span-12"
          action={
            efTrend.trendDeltaPct != null ? (
              <span
                className={`visual-pill visual-pill--${
                  efTrend.trendDirection === "up" ? "good" : efTrend.trendDirection === "down" ? "hot" : "neutral"
                }`}
              >
                {efTrend.trendDirection === "up"
                  ? `↑ +${efTrend.trendDeltaPct}% ฟิตขึ้น`
                  : efTrend.trendDirection === "down"
                    ? `↓ ${efTrend.trendDeltaPct}%`
                    : `คงที่ (${efTrend.trendDeltaPct > 0 ? "+" : ""}${efTrend.trendDeltaPct}%)`}
              </span>
            ) : undefined
          }
        >
          {efTrend.points.length === 0 ? (
            <p className="chart-note">ยังไม่มีข้อมูล Easy / Long run เพียงพอสำหรับคำนวณ EF</p>
          ) : (
            <>
              <div className="ef-summary-row">
                <div className="ef-stat">
                  <span>EF ล่าสุด</span>
                  <strong>{efTrend.latestEf?.toFixed(2) ?? "-"}</strong>
                </div>
                <div className="ef-stat">
                  <span>เฉลี่ย 4 ครั้ง</span>
                  <strong>{efTrend.rollingEf?.toFixed(2) ?? "-"}</strong>
                </div>
                <div className="ef-stat">
                  <span>ดีที่สุด</span>
                  <strong>{efTrend.bestEf?.toFixed(2) ?? "-"}</strong>
                </div>
                <div className="ef-stat">
                  <span>หมุด 10:00/km Z2</span>
                  <strong>{efTrend.milestone10MinEf.toFixed(2)}</strong>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <ComposedChart data={efTrend.points} margin={chartMargin}>
                  <CartesianGrid {...chartGrid} />
                  <XAxis dataKey="date" {...chartAxis} />
                  <YAxis domain={["auto", "auto"]} {...chartAxis} />
                  <ChartTooltip
                    formatter={(value, name, item) => [
                      Number(value).toFixed(2),
                      (item as { dataKey?: string } | undefined)?.dataKey === "efRolling" || name === "เฉลี่ย 4 ครั้ง"
                        ? "เฉลี่ย 4 ครั้ง"
                        : "EF รายครั้ง",
                    ]}
                    labelFormatter={(label, payload) => {
                      const pt = payload?.[0]?.payload as { paceSecPerKm?: number; avgHrBpm?: number; includesWalkWuCd?: boolean } | undefined;
                      if (!pt?.paceSecPerKm || !pt?.avgHrBpm) return String(label);
                      return `${label} · ${pace(pt.paceSecPerKm)} @ ${pt.avgHrBpm} bpm${pt.includesWalkWuCd ? " (รวม WU/CD)" : " (ช่วง Main)"}`;
                    }}
                  />
                  <ReferenceLine
                    y={efTrend.milestone10MinEf}
                    stroke={chartColors.accent}
                    strokeDasharray="6 6"
                    label={{
                      value: `เป้า Z2 10:00/km (${efTrend.milestone10MinEf.toFixed(2)})`,
                      position: "insideTopLeft",
                      fontSize: 11,
                      fill: chartColors.accent,
                    }}
                  />
                  <Line
                    dataKey="ef"
                    stroke={chartColors.blue}
                    strokeWidth={1.75}
                    strokeOpacity={0.55}
                    dot={{ r: 3.5, fill: chartColors.blue, strokeWidth: 0 }}
                    activeDot={{ r: 6, strokeWidth: 0 }}
                    name="EF รายครั้ง"
                  />
                  <Line
                    dataKey="efRolling"
                    stroke={chartColors.primary}
                    strokeWidth={3}
                    dot={false}
                    activeDot={{ r: 6, fill: chartColors.primary, strokeWidth: 0 }}
                    name="เฉลี่ย 4 ครั้ง"
                  />
                </ComposedChart>
              </ResponsiveContainer>
              <p className="chart-note">
                หากไฟล์มี lap แยก WU/CD ระบบจะคำนวณเฉพาะช่วง Main ให้เทียบหมุด 10:00/km ({efTrend.milestone10MinEf.toFixed(2)}) ได้ตรงความฟิตจริง ส่วนไฟล์ auto-lap จะใช้ค่าเฉลี่ยรวมทั้ง session (มี WU/CD ปนเล็กน้อย)
              </p>
            </>
          )}
        </Panel>

        <Panel title="Cadence trend" subtitle={`รอบขา spm · เป้า ${TARGET_CADENCE_MIN}–${TARGET_CADENCE_MAX} · ต่ำกว่า 165 = stride สูง risk บาดเจ็บ`} className="span-12">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={cadenceRows} margin={chartMargin}>
              <CartesianGrid {...chartGrid} />
              <XAxis dataKey="date" {...chartAxis} />
              <YAxis domain={["dataMin - 5", "dataMax + 5"]} {...chartAxis} />
              <ChartTooltip />
              <ReferenceLine y={TARGET_CADENCE_MIN} stroke={chartColors.primary} strokeDasharray="6 6" label={{ value: `${TARGET_CADENCE_MIN}`, position: "insideTopLeft", fontSize: 11, fill: chartColors.primary }} />
              <ReferenceLine y={TARGET_CADENCE_MAX} stroke={chartColors.primary} strokeDasharray="6 6" label={{ value: `${TARGET_CADENCE_MAX}`, position: "insideTopLeft", fontSize: 11, fill: chartColors.primary }} />
              <ReferenceLine y={165} stroke={chartColors.accent} strokeDasharray="3 3" label={{ value: "warn 165", position: "insideBottomLeft", fontSize: 10, fill: chartColors.accent }} />
              <Line dataKey="cadence" stroke={chartColors.primary} strokeWidth={3} dot={{ r: 4, fill: chartColors.primary, strokeWidth: 0 }} activeDot={{ r: 7, strokeWidth: 0 }} name="Cadence spm" />
            </LineChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="🦵 GCT · Stride length" subtitle="Ground contact time (ยิ่งต่ำยิ่งดี) และ stride length — ตัวชี้วัด running economy ข้ามเวลา" className="span-12">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={cadenceRows} margin={chartMargin}>
              <CartesianGrid {...chartGrid} />
              <XAxis dataKey="date" {...chartAxis} />
              <YAxis yAxisId="left" domain={["dataMin - 10", "dataMax + 10"]} {...chartAxis} label={{ value: "GCT ms", angle: -90, position: "insideLeft", fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" domain={["dataMin - 5", "dataMax + 5"]} {...chartAxis} label={{ value: "stride cm", angle: 90, position: "insideRight", fontSize: 11 }} />
              <ChartTooltip />
              <Line yAxisId="left" dataKey="gct" stroke={chartColors.accent} strokeWidth={3} dot={{ r: 3, fill: chartColors.accent, strokeWidth: 0 }} name="GCT ms" connectNulls={false} />
              <Line yAxisId="right" dataKey="stride" stroke={chartColors.blue} strokeWidth={2.5} strokeDasharray="6 6" dot={false} name="Stride length cm" connectNulls={false} />
            </LineChart>
          </ResponsiveContainer>
          <div style={{ fontSize: "0.75rem", color: "var(--color-muted)", marginTop: 4 }}>
            GCT ลดลงเรื่อย ๆ = พื้นสัมผัสสั้นลง ประสิทธิภาพวิ่งดีขึ้น · stride length ควรเพิ่มพร้อม cadence ที่คงที่ ไม่ใช่ยาวขึ้นจาก overstride
          </div>
        </Panel>

        <Panel title="Pace trend" subtitle="ค่าเพซยิ่งต่ำยิ่งเร็ว · เป้า 7:00/km" className="span-12">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={rows} margin={chartMargin}>
              <ChartGradientDefs />
              <CartesianGrid {...chartGrid} />
              <XAxis dataKey="date" {...chartAxis} />
              <YAxis reversed domain={paceDomain} {...chartAxis} />
              <ChartTooltip formatter={(value) => [`${Number(value).toFixed(2)} นาที/กม.`, "เพซ"]} />
              <ReferenceLine y={TARGET_ZONE2_PACE_MIN} stroke={chartColors.accent} strokeDasharray="6 6" label={{ value: "เป้า 7:00", position: "insideTopRight", fontSize: 11, fill: chartColors.accent }} />
              <Area dataKey="pace" stroke={chartColors.primary} fill="url(#paceArea)" strokeWidth={3} name="เพซ นาที/กม." activeDot={{ r: 6, strokeWidth: 0 }} />
            </AreaChart>
          </ResponsiveContainer>
        </Panel>
      </div>
    </section>
  );
}
