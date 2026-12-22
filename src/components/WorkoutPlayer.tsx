import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronLeft, ChevronRight, Copy, Pause, Play, TriangleAlert, Volume2, VolumeX, X } from "lucide-react";
import { MoveFigure } from "./MoveFigure";
import { strengthFigures } from "../data/strengthFigures";
import { movesByKey, type StrengthSession } from "../data/strengthMoves";
import { achieved, buildWorkout, workoutLogText, type RestStep, type WorkStep } from "../utils/strengthWorkout";

const REST_LABEL: Record<RestStep["reason"], string> = {
  start: "เตรียมตัว",
  side: "สลับข้าง",
  move: "พัก — เปลี่ยนท่า",
  set: "พักระหว่างเซต",
  round: "พัก — เริ่มรอบใหม่",
};

const sideText = (step: WorkStep) => {
  if (!step.side) return null;
  return strengthFigures[step.key].sideLabels?.[step.side] ?? (step.side === "left" ? "ข้างซ้าย" : "ข้างขวา");
};
const isFlipped = (step: WorkStep) => step.side != null && step.side !== (strengthFigures[step.key].drawnSide ?? "right");
const targetText = (step: WorkStep) => {
  const alternate = strengthFigures[step.key].sides === "alternate" ? "/ข้าง" : "";
  if (step.hold != null) return `ค้าง ${step.hold} วินาที`;
  return step.reps != null ? `${step.reps} ครั้ง${alternate}` : "ทำจนเหลือแรงอีก 2-3 ครั้ง";
};

export function WorkoutPlayer({ session, rounds, onClose }: { session: StrengthSession; rounds: number; onClose: () => void }) {
  const steps = useMemo(() => buildWorkout(session, rounds), [session, rounds]);
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(true);
  const [extra, setExtra] = useState(0);
  const [done, setDone] = useState<Record<number, number>>({});
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const step = steps[index];
  const finished = !step;
  const limit = step?.seconds == null ? null : step.seconds + extra;
  const work = step?.kind === "work" ? step : steps.slice(index).find((item): item is WorkStep => item.kind === "work");
  const count = step?.kind === "work" ? achieved(step, elapsed) : 0;
  const left = limit == null ? null : Math.max(0, Math.ceil(limit - elapsed));

  const beep = useCallback((frequency: number, seconds = 0.12) => {
    if (!sound) return;
    try {
      const ctx = (audio.current ??= new AudioContext());
      void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch {
      // เบราว์เซอร์ไม่ให้เล่นเสียง — ภาพกับตัวเลขยังทำงานครบ
    }
  }, [sound]);

  const go = useCallback((next: number) => {
    setIndex(Math.max(0, Math.min(steps.length, next)));
    setElapsed(0);
    setExtra(0);
  }, [steps.length]);

  const advance = useCallback(() => {
    if (step?.kind === "work") setDone((prev) => ({ ...prev, [index]: achieved(step, elapsed) }));
    go(index + 1);
  }, [step, index, elapsed, go]);

  const back = () => {
    // ย้อนไปท่าก่อนหน้า ไม่ใช่ช่วงพักก่อนหน้า
    let target = index - 1;
    while (target > 0 && steps[target].kind === "rest") target -= 1;
    go(target);
  };

  // นาฬิกา — จำกัด delta ไว้ เพื่อให้หยุดเองเมื่อสลับแอปหรือล็อกจอ แทนที่จะข้ามไปหลายท่า
  useEffect(() => {
    if (paused || finished) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const delta = Math.min(0.25, (now - last) / 1000);
      last = now;
      setElapsed((value) => value + delta);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paused, finished, index]);

  useEffect(() => {
    if (limit != null && elapsed >= limit) advance();
  }, [elapsed, limit, advance]);

  // เสียง: นับครั้ง · 3 วินาทีสุดท้าย · เริ่มท่าใหม่
  const countdown = left != null && left > 0 && left <= 3 && (step?.kind === "rest" || (step?.kind === "work" && step.hold != null));
  useEffect(() => { if (countdown) beep(660); }, [countdown, left, beep]);
  useEffect(() => { if (step?.kind === "work" && step.hold == null && count > 0) beep(520, 0.07); }, [step, count, beep]);
  useEffect(() => {
    if (step?.kind !== "work") return;
    beep(990, 0.25);
    navigator.vibrate?.(120);
  }, [step, beep]);
  useEffect(() => () => { void audio.current?.close(); }, []);

  // กันจอดับระหว่างเล่น (ขอใหม่ทุกครั้งที่กลับมาที่หน้านี้)
  useEffect(() => {
    if (finished) return;
    let lock: WakeLockSentinel | null = null;
    let alive = true;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock?.request("screen");
        if (alive) lock = next ?? null;
        else void next?.release();
      } catch {
        // แบตต่ำหรือเบราว์เซอร์ไม่รองรับ — จอดับตามปกติ
      }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, [finished]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
      if (event.key !== "Tab") return;
      const nodes = dialog.current?.querySelectorAll<HTMLElement>("button:not(:disabled), textarea");
      if (!nodes?.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, []);

  const move = work && movesByKey.get(work.key);
  const log = finished ? workoutLogText(session, steps, done) : "";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(log);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
  };

  return createPortal(
    <div className="kb-player" role="dialog" aria-modal="true" aria-label={`เล่นตาม ${session.title}`} ref={dialog} tabIndex={-1}>
      <div className="kb-player-top">
        <div>
          <strong>{session.short}</strong>
          <span>{finished ? "จบแล้ว" : work && `${work.finisher ? "Finisher · " : ""}${session.mode === "circuit" || work.finisher ? "รอบ" : "เซต"} ${work.set}/${work.sets}`}</span>
        </div>
        <button type="button" onClick={() => setSound((value) => !value)} aria-pressed={sound} aria-label={sound ? "ปิดเสียง" : "เปิดเสียง"}>
          {sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </button>
        <button type="button" onClick={onClose} aria-label="ปิดโหมดเล่นตาม"><X size={20} /></button>
      </div>
      <div className="kb-player-progress" aria-hidden="true"><i style={{ width: `${(index / steps.length) * 100}%` }} /></div>

      {!finished && work && move && (
        <>
          <div className={`kb-player-main${step.kind === "rest" ? " resting" : ""}`}>
            <MoveFigure
              moveKey={work.key}
              label={`สาธิต ${move.name}`}
              className="kb-player-figure"
              flip={isFlipped(work)}
              phase={elapsed / strengthFigures[work.key].tempo}
            />
            <div className="kb-player-info">
              {step.kind === "rest" && <p className="kb-player-rest">{REST_LABEL[step.reason]} · ต่อไป</p>}
              <h2>{move.name}</h2>
              {sideText(work) && <span className="kb-player-side">{sideText(work)}</span>}
              <p className="kb-player-count" aria-live={step.kind === "rest" ? "off" : "polite"}>
                {step.kind === "rest" || step.hold != null ? <>{left}<small> วินาที</small></> : <>{count}<small>{step.reps != null ? ` / ${step.reps} ครั้ง` : " ครั้ง"}</small></>}
              </p>
              {(step.kind === "rest" || step.reps == null) && <p className="kb-player-target">{targetText(work)}</p>}
              <p className="kb-player-cue">{move.cue}</p>
            </div>
          </div>
          <div className="kb-player-controls">
            <button type="button" className="ghost" onClick={back} disabled={index === 0}><ChevronLeft size={20} /> ย้อน</button>
            <button type="button" className="ghost" onClick={() => setPaused((value) => !value)}>
              {paused ? <Play size={20} /> : <Pause size={20} />} {paused ? "เล่นต่อ" : "หยุด"}
            </button>
            {step.kind === "rest" && <button type="button" className="ghost" onClick={() => setExtra((value) => value + 15)}>+15 วิ</button>}
            <button type="button" onClick={advance}>{step.kind === "rest" ? "เริ่มเลย" : "จบเซตนี้"} <ChevronRight size={20} /></button>
          </div>
          <p className="kb-player-warn"><TriangleAlert size={14} /> มีอาการหน้าแข้งขวาเมื่อไหร่ หยุดทันที</p>
        </>
      )}

      {finished && (
        <div className="kb-player-done">
          <Check size={44} />
          <h2>{log ? "เก่งมาก จบชุดแล้ว" : "ยังไม่ได้บันทึกท่าไหน"}</h2>
          {log && (
            <>
              <p>หน้านี้ยังไม่บันทึกผลให้เอง — คัดลอกข้อความนี้ส่งในแชตเพื่อลง log ตัวเลขนับตามจังหวะในแอป ถ้าทำจริงไม่ตรง บอกเพิ่มในแชตได้</p>
              <textarea readOnly value={log} rows={Math.min(12, log.split("\n").length + 3)} aria-label="ข้อความสำหรับลง log" onFocus={(event) => event.currentTarget.select()} />
              <button type="button" onClick={copy}><Copy size={18} /> {copied === "ok" ? "คัดลอกแล้ว" : "คัดลอกผล"}</button>
              {copied === "fail" && <p role="alert">คัดลอกไม่ได้ — แตะที่ข้อความแล้วเลือกคัดลอกเอง</p>}
            </>
          )}
          <button type="button" className="ghost" onClick={onClose}>ปิด</button>
        </div>
      )}
    </div>,
    document.body,
  );
}
