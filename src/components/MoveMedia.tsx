import { useEffect, useRef, useState } from "react";
import type { StrengthMove } from "../data/strengthMoves";

const stillOnly = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function Clip({ src, poster, alt, className }: { src: string; poster: string; alt: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || stillOnly()) return;
    // เล่นเฉพาะตอนอยู่ในจอ ประหยัดแบตและเน็ต
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) node.play().catch(() => {});
      else node.pause();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <video ref={ref} className={className} src={src} poster={poster} aria-label={alt} muted loop playsInline preload="none" />;
}

/** สลับ 2 เฟรม (เริ่ม/สุดช่วง) */
function FlipImage({ frames, alt, className }: { frames: [string, string]; alt: string; className?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (stillOnly()) return;
    const id = setInterval(() => setI((v) => (v === 0 ? 1 : 0)), 900);
    return () => clearInterval(id);
  }, []);
  return <img src={frames[i]} alt={alt} loading="lazy" className={className} />;
}

/** คลิปหรือภาพประกอบของท่า — ไม่มีสื่อที่ตรงท่า = ไม่แสดงอะไร */
export function MoveMedia({ move, className }: { move: StrengthMove; className?: string }) {
  const alt = `ภาพประกอบ ${move.name}`;
  if (move.clip) return <Clip {...move.clip} alt={alt} className={className} />;
  if (move.frames) return <FlipImage frames={move.frames} alt={alt} className={className} />;
  return null;
}
