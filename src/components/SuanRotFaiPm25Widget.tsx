import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Wind } from "lucide-react";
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
      setError("โหลดค่า PM2.5 ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const currentAssessment = assessPm25(payload?.currentPm25);
  const stripLevel = payload ? currentAssessment.level : "moderate";

  return (
    <section
      className={`pm25-strip pm25-level--${stripLevel}`}
      aria-label={`PM2.5 ${SUAN_ROT_FAI_COORDS.name}`}
    >
      <div className="pm25-strip-main">
        <span className="pm25-strip-icon" aria-hidden="true">
          <Wind size={15} />
        </span>
        <span className="pm25-strip-place">{SUAN_ROT_FAI_COORDS.name}</span>
        {loading && !payload ? (
          <span className="pm25-strip-muted">กำลังเช็ก PM2.5...</span>
        ) : error && !payload ? (
          <span className="pm25-strip-muted">{error}</span>
        ) : payload ? (
          <>
            <strong className="pm25-strip-val">
              {payload.currentPm25 != null ? `${payload.currentPm25.toFixed(1)}` : "-"}
              <small> µg/m³</small>
            </strong>
            <span
              className={`pm25-verdict pm25-badge--${currentAssessment.level}`}
              title={currentAssessment.advice}
            >
              {currentAssessment.label}
            </span>
          </>
        ) : null}
      </div>

      <div className="pm25-strip-right">
        {payload && payload.days.length > 0 && (
          <div className="pm25-strip-days">
            {payload.days.map((day) => {
              const isToday = day.date === today;
              const tooltip = `${day.weekdayLabel} ${shortDate(day.date)} · เช้า ${day.morningAvg ?? "-"} · เย็น ${day.eveningAvg ?? "-"} · สูงสุด ${day.dayMax ?? "-"} µg/m³ (${day.bestWindow}) — ${day.assessment.label}`;
              return (
                <div
                  key={day.date}
                  className={`pm25-mini-pill pm25-badge--${day.assessment.level}${isToday ? " is-today" : ""}`}
                  title={tooltip}
                >
                  <span className={`pm25-dot pm25-dot--${day.assessment.level}`} aria-hidden="true" />
                  <span className="pm25-mini-day">{isToday ? "วันนี้" : day.weekdayLabel}</span>
                  <strong>{day.bestPm25 != null ? Math.round(day.bestPm25) : "-"}</strong>
                </div>
              );
            })}
          </div>
        )}
        <button
          type="button"
          className="pm25-refresh-btn"
          onClick={() => void load(true)}
          disabled={loading}
          title={payload?.updatedAt ? `รีเฟรชค่า PM2.5 (อัปเดต ${payload.updatedAt})` : "รีเฟรชค่า PM2.5"}
          aria-label="รีเฟรชค่า PM2.5"
        >
          <RefreshCw size={13} className={loading ? "pm25-spin" : undefined} />
        </button>
      </div>
    </section>
  );
}
