import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Wind } from "lucide-react";
import { Panel } from "./Panel";
import {
  SUAN_ROT_FAI_COORDS,
  SUAN_ROT_FAI_PM25_URL,
  assessPm25,
  summarizeDailyPm25,
  type DailyPm25Summary,
} from "../utils/airQuality";
import { shortDate } from "../utils/format";

type AirQualityPayload = {
  currentPm25: number | null;
  currentAqi: number | null;
  updatedAt: string;
  days: DailyPm25Summary[];
};

const CACHE_TTL_MS = 30 * 60 * 1000;
let cachedPayload: { fetchedAt: number; data: AirQualityPayload } | null = null;

async function fetchSuanRotFaiPm25(): Promise<AirQualityPayload> {
  const res = await fetch(SUAN_ROT_FAI_PM25_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as {
    current?: { pm2_5?: number | null; us_aqi?: number | null; time?: string };
    hourly?: { time?: string[]; pm2_5?: Array<number | null> };
  };
  const days = summarizeDailyPm25(json.hourly?.time ?? [], json.hourly?.pm2_5 ?? []);
  return {
    currentPm25: json.current?.pm2_5 != null ? Math.round(json.current.pm2_5 * 10) / 10 : null,
    currentAqi: json.current?.us_aqi != null ? Math.round(json.current.us_aqi) : null,
    updatedAt: json.current?.time?.slice(11, 16) ?? "",
    days: days.slice(0, 5),
  };
}

export function SuanRotFaiPm25Widget({ today }: { today: string }) {
  const [payload, setPayload] = useState<AirQualityPayload | null>(() =>
    cachedPayload && Date.now() - cachedPayload.fetchedAt < CACHE_TTL_MS ? cachedPayload.data : null,
  );
  const [loading, setLoading] = useState(!payload);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (force = false) => {
    if (!force && cachedPayload && Date.now() - cachedPayload.fetchedAt < CACHE_TTL_MS) {
      setPayload(cachedPayload.data);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSuanRotFaiPm25();
      cachedPayload = { fetchedAt: Date.now(), data };
      setPayload(data);
    } catch {
      setError("ดึงค่า PM2.5 ไม่สำเร็จ (เช็กอินเทอร์เน็ตแล้วลองรีเฟรช)");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const currentAssessment = assessPm25(payload?.currentPm25);

  return (
    <Panel
      title={`🌫️ PM2.5 ${SUAN_ROT_FAI_COORDS.name}`}
      subtitle="ค่าฝุ่นปัจจุบันและรายวัน (ช่วงเช้า 05–08 น. vs เย็น 17–20 น.) · เกณฑ์ไทย ≤ 37.5 µg/m³"
      className="span-12"
      action={
        <button
          type="button"
          className="pm25-refresh-btn"
          onClick={() => void load(true)}
          disabled={loading}
          aria-label="รีเฟรชค่า PM2.5"
        >
          <RefreshCw size={14} className={loading ? "pm25-spin" : undefined} />
          <span>{payload?.updatedAt ? `อัปเดต ${payload.updatedAt}` : "รีเฟรช"}</span>
        </button>
      }
    >
      {loading && !payload ? (
        <p className="chart-note">กำลังดึงค่า PM2.5 แถวสวนรถไฟ...</p>
      ) : error && !payload ? (
        <p className="chart-note">{error}</p>
      ) : payload ? (
        <div className="pm25-stack">
          <div className={`pm25-now pm25-now--${currentAssessment.tone}`}>
            <div className="pm25-now-left">
              <Wind size={18} />
              <div>
                <div className="pm25-now-title">
                  ตอนนี้{" "}
                  <strong>
                    {payload.currentPm25 != null ? `${payload.currentPm25.toFixed(1)} µg/m³` : "-"}
                  </strong>
                  {payload.currentAqi != null && <span className="pm25-aqi">US AQI {payload.currentAqi}</span>}
                </div>
                <div className="pm25-now-advice">{currentAssessment.advice}</div>
              </div>
            </div>
            <span className={`visual-pill visual-pill--${currentAssessment.tone}`}>{currentAssessment.label}</span>
          </div>

          <div className="pm25-days-grid">
            {payload.days.map((day) => {
              const isToday = day.date === today;
              return (
                <div key={day.date} className={`pm25-day-card pm25-day-card--${day.assessment.tone}${isToday ? " is-today" : ""}`}>
                  <div className="pm25-day-head">
                    <strong>{isToday ? "วันนี้" : `${day.weekdayLabel} ${shortDate(day.date)}`}</strong>
                    <span className={`pm25-day-badge pm25-day-badge--${day.assessment.tone}`}>
                      {day.assessment.shortLabel}
                    </span>
                  </div>
                  <div className="pm25-day-windows">
                    <div>
                      <span>เช้า</span>
                      <strong>{day.morningAvg != null ? day.morningAvg.toFixed(0) : "-"}</strong>
                    </div>
                    <div>
                      <span>เย็น</span>
                      <strong>{day.eveningAvg != null ? day.eveningAvg.toFixed(0) : "-"}</strong>
                    </div>
                    <div>
                      <span>สูงสุด</span>
                      <strong>{day.dayMax != null ? day.dayMax.toFixed(0) : "-"}</strong>
                    </div>
                  </div>
                  <div className="pm25-day-foot">{day.bestWindow}</div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </Panel>
  );
}
