import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, RefreshCw, Wind } from "lucide-react";
import {
  SUAN_ROT_FAI_COORDS,
  SUAN_ROT_FAI_PM25_URL,
  assessPm25,
  summarizeDailyPm25,
  type DailyPm25Summary,
} from "../utils/airQuality";
import { todayIso } from "../utils/data";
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

export function SuanRotFaiPm25Widget({ today = todayIso() }: { today?: string }) {
  const [payload, setPayload] = useState<AirQualityPayload | null>(() =>
    cachedPayload && Date.now() - cachedPayload.fetchedAt < CACHE_TTL_MS ? cachedPayload.data : null,
  );
  const [loading, setLoading] = useState(!payload);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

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
      setError("โหลดค่าฝุ่นไม่ได้");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const currentAssessment = assessPm25(payload?.currentPm25);
  const level = payload ? currentAssessment.level : "moderate";
  const pillValue = payload?.currentPm25 != null ? `${Math.round(payload.currentPm25)}` : "-";

  return (
    <div className="pm25-header-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`pm25-header-pill pm25-badge--${level}`}
        onClick={() => {
          if (error && !payload) {
            void load(true);
          } else {
            setOpen((prev) => !prev);
          }
        }}
        aria-expanded={open}
        aria-label={`PM2.5 ${SUAN_ROT_FAI_COORDS.name}: ${pillValue} µg/m³ ${currentAssessment.label}`}
        title={`${SUAN_ROT_FAI_COORDS.name} · ${currentAssessment.label} (คลิกดูรายวัน 5 วัน)`}
      >
        <span className={`pm25-dot pm25-dot--${level}`} aria-hidden="true" />
        <span className="pm25-place-text">สวนรถไฟ</span>
        {loading && !payload ? (
          <span className="pm25-pill-status">PM2.5 ...</span>
        ) : error && !payload ? (
          <span className="pm25-pill-status">PM2.5 รีเฟรช</span>
        ) : (
          <>
            <strong className="pm25-pill-val">{pillValue}</strong>
            <span className="pm25-pill-verdict">{currentAssessment.shortLabel}</span>
            <ChevronDown size={13} className={`pm25-chev${open ? " is-open" : ""}`} aria-hidden="true" />
          </>
        )}
      </button>

      {open && payload && (
        <div className="pm25-popover" role="dialog" aria-label={`พยากรณ์ PM2.5 ${SUAN_ROT_FAI_COORDS.name}`}>
          <div className="pm25-pop-head">
            <div className="pm25-pop-title">
              <Wind size={15} />
              <div>
                <strong>{SUAN_ROT_FAI_COORDS.name}</strong>
                <span>
                  ตอนนี้ {payload.currentPm25 != null ? `${payload.currentPm25.toFixed(1)} µg/m³` : "-"}
                  {payload.currentAqi != null ? ` · AQI ${payload.currentAqi}` : ""}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="pm25-refresh-btn"
              onClick={() => void load(true)}
              disabled={loading}
              aria-label="รีเฟรชค่า PM2.5"
              title={payload.updatedAt ? `อัปเดต ${payload.updatedAt}` : "รีเฟรช"}
            >
              <RefreshCw size={13} className={loading ? "pm25-spin" : undefined} />
            </button>
          </div>

          <div className={`pm25-pop-verdict pm25-badge--${level}`}>
            <span className={`pm25-dot pm25-dot--${level}`} aria-hidden="true" />
            <div>
              <strong>{currentAssessment.label}</strong>
              <small>{currentAssessment.advice}</small>
            </div>
          </div>

          <div className="pm25-pop-days">
            {payload.days.map((day) => {
              const isToday = day.date === today;
              return (
                <div key={day.date} className={`pm25-pop-row${isToday ? " is-today" : ""}`}>
                  <div className="pm25-pop-day">
                    <strong>{isToday ? "วันนี้" : `${day.weekdayLabel} ${shortDate(day.date)}`}</strong>
                    <small>{day.bestWindow}</small>
                  </div>
                  <div className="pm25-pop-nums">
                    <span>เช้า {day.morningAvg != null ? Math.round(day.morningAvg) : "-"}</span>
                    <span>เย็น {day.eveningAvg != null ? Math.round(day.eveningAvg) : "-"}</span>
                  </div>
                  <span className={`pm25-mini-pill pm25-badge--${day.assessment.level}`}>
                    <span className={`pm25-dot pm25-dot--${day.assessment.level}`} aria-hidden="true" />
                    <strong>{day.bestPm25 != null ? Math.round(day.bestPm25) : "-"}</strong>
                    <span>{day.assessment.shortLabel}</span>
                  </span>
                </div>
              );
            })}
          </div>

          <div className="pm25-pop-legend">
            <span><i className="pm25-dot pm25-dot--safe" /> &lt;25 ปลอดภัย</span>
            <span><i className="pm25-dot pm25-dot--moderate" /> 25–37 เบา</span>
            <span><i className="pm25-dot pm25-dot--caution" /> 38–50 ลด</span>
            <span><i className="pm25-dot pm25-dot--high" /> &gt;50 งด</span>
          </div>
        </div>
      )}
    </div>
  );
}
