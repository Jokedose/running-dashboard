import { useEffect, useRef, useState } from "react";
import { strengthFigures } from "../data/strengthFigures";
import { jointsOf, poseAt, type Joints, type MoveFigureSpec, type Prop, type Pt } from "../utils/strengthFigure";

const NEAR = "#46534e";
const FAR = "#b4ada0";
const SHIRT = "#4f8a78";
const BELL = "#9a5b1f";
const LINE = "#cfc7b8";

const pts = (points: Pt[]) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

function Limb({ points, color, width = 7.5 }: { points: Pt[]; color: string; width?: number }) {
  return <polyline points={pts(points)} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
}

function Kettlebell({ at, off, flip }: { at: Pt; off: Pt; flip: boolean }) {
  // หูจับชี้เข้าหามือเสมอ
  const turn = (Math.atan2(-off[0], off[1]) * 180) / Math.PI;
  return (
    <g transform={`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)})`}>
      <path transform={`rotate(${turn.toFixed(0)})`} d="M-5 -4 C-7 -14 7 -14 5 -4" fill="none" stroke={BELL} strokeWidth={3} strokeLinecap="round" />
      <circle r={8.5} fill={BELL} stroke="#fdfcfa" strokeWidth={1} />
      {/* กลับด้านซ้ำเพื่อให้เลข 8 อ่านได้ แม้ภาพทั้งตัวถูกกลับข้าง */}
      <text transform={flip ? "scale(-1 1)" : undefined} y={3.6} textAnchor="middle" fontSize={10} fontWeight={800} fill="#fff">8</text>
    </g>
  );
}

function Scenery({ item }: { item: Prop }) {
  if (item.kind === "mat") return <rect x={18} y={120} width={164} height={5} rx={2.5} fill="#cfdcd5" />;
  if (item.kind === "wall") return <rect x={item.side === "left" ? item.x - 7 : item.x} y={-30} width={7} height={151} fill={LINE} />;
  const legTop = item.y + 5;
  return (
    <g fill={LINE}>
      <rect x={item.x} y={item.y} width={item.width} height={6} rx={2} />
      <rect x={item.x + (item.kind === "table" ? item.width - 8 : 3)} y={legTop} width={4} height={121 - legTop} />
      <rect x={item.x + item.width - (item.kind === "table" ? 20 : 7)} y={legTop} width={4} height={121 - legTop} />
    </g>
  );
}

function Body({ joints, spec, flip }: { joints: Joints; spec: MoveFigureSpec; flip: boolean }) {
  const { head, neck, hip, arm1, arm2, leg1, leg2, bell } = joints;
  const far = spec.front ? NEAR : FAR;
  const bellNode = bell && spec.bell && <Kettlebell at={bell} off={spec.bell.off} flip={flip} />;
  // KB Halo: ครึ่งวงหลังต้องอยู่หลังศีรษะ
  const behindHead = !!spec.front && spec.bell?.at === "both" && !!bell && bell[1] < head[1] - 6;
  return (
    <>
      {behindHead && <><Limb points={arm2} color={far} width={6.5} /><Limb points={arm1} color={NEAR} width={6.5} />{bellNode}</>}
      {!behindHead && <Limb points={arm2} color={far} width={6.5} />}
      <Limb points={leg2} color={far} />
      {spec.front ? (
        <polygon points={pts([[neck[0] - 9, neck[1]], [neck[0] + 9, neck[1]], [hip[0] + 5, hip[1]], [hip[0] - 5, hip[1]]])} fill={SHIRT} stroke={SHIRT} strokeWidth={8} strokeLinejoin="round" />
      ) : (
        <Limb points={[neck, hip]} color={SHIRT} width={14} />
      )}
      <Limb points={leg1} color={NEAR} />
      <circle cx={head[0]} cy={head[1]} r={8.5} fill={NEAR} />
      {!behindHead && <>{bellNode}<Limb points={arm1} color={NEAR} width={6.5} /></>}
    </>
  );
}

const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * ภาพสาธิตท่า
 * - ส่ง phase มา = ให้ผู้เรียกคุมจังหวะ (โหมดเล่นตาม)
 * - animate = ขยับเองเมื่ออยู่ในจอ · ไม่ใส่ = ภาพนิ่ง ท่าเริ่มแบบจางซ้อนท่าสุดช่วง
 */
export function MoveFigure({ moveKey, label, phase, animate = false, flip = false, className }: {
  moveKey: string;
  label: string;
  phase?: number;
  animate?: boolean;
  flip?: boolean;
  className?: string;
}) {
  const spec = strengthFigures[moveKey];
  const ref = useRef<SVGSVGElement>(null);
  const [own, setOwn] = useState<number | null>(null);
  const tempo = spec?.tempo;

  useEffect(() => {
    const node = ref.current;
    if (!animate || !tempo || !node || reducedMotion()) return;
    let timer: number | undefined;
    const started = performance.now();
    const stop = () => { window.clearInterval(timer); timer = undefined; };
    const observer = new IntersectionObserver(([entry]) => {
      stop();
      if (entry.isIntersecting) timer = window.setInterval(() => setOwn(((performance.now() - started) / 1000 / tempo) % 1), 50);
    });
    observer.observe(node);
    return () => { observer.disconnect(); stop(); };
  }, [animate, tempo]);

  if (!spec) return null;
  const at = phase ?? own;
  const start = jointsOf(spec, poseAt(spec, 0));
  const n = spec.keys.length;
  const main = at == null ? jointsOf(spec, n > 1 ? spec.keys[1] : spec.keys[0]) : jointsOf(spec, poseAt(spec, at));

  return (
    <svg ref={ref} className={className} viewBox={spec.view === "floor" ? "16 26 168 104" : "-6 -34 212 164"} role="img" aria-label={label}>
      <g transform={flip ? "translate(200 0) scale(-1 1)" : undefined}>
        <line x1={-10} x2={210} y1={122} y2={122} stroke={LINE} strokeWidth={2} />
        {spec.props?.map((item, i) => <Scenery key={i} item={item} />)}
        {at == null && <g opacity={0.22}><Body joints={start} spec={spec} flip={flip} /></g>}
        <Body joints={main} spec={spec} flip={flip} />
      </g>
    </svg>
  );
}
