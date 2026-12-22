/* ─────────────────────────────────────────────
   หุ่นสาธิตท่า strength — คำนวณข้อต่อจากท่าต้นแบบ (pose) ด้วย IK 2 ท่อน
   pose บอกแค่ตำแหน่งสะโพก มุมลำตัว ปลายมือ และข้อเท้า ส่วนศอก/เข่าคำนวณเอง
   ความยาวแขนขาจึงคงที่ตลอดการเคลื่อนไหว ไม่ยืดหดเวลา interpolate
   ───────────────────────────────────────────── */

export type Pt = [number, number];

export type Pose = {
  hip: Pt;
  /** มุมจากสะโพกไปไหล่ (องศา, -90 = ตั้งตรง, 0 = ชี้ขวา) */
  torso: number;
  /** มุมหัวเทียบกับลำตัว */
  head?: number;
  /** 1 = แขน/ขาด้านใกล้คนดู · 2 = ด้านไกล */
  h1: Pt;
  h2: Pt;
  f1: Pt;
  f2: Pt;
  /** มุมปลายเท้า */
  toe1?: number;
  toe2?: number;
  /** กำหนดศอก/เข่าเอง ใช้กับมุมมองที่แขนขาพุ่งเข้าหาคนดู */
  e1?: Pt;
  e2?: Pt;
  k1?: Pt;
  k2?: Pt;
};

export type Prop =
  | { kind: "wall"; x: number; side: "left" | "right" }
  | { kind: "bench"; x: number; width: number; y: number }
  | { kind: "table"; x: number; width: number; y: number }
  | { kind: "mat" };

export type MoveFigureSpec = {
  /** ท่าหลักเรียงตามลำดับ แล้ววนกลับท่าแรก */
  keys: Pose[];
  /** สัดส่วนเวลาของแต่ละช่วง (keys[i] → keys[i+1]) */
  beats?: number[];
  /** วินาทีต่อ 1 ครั้ง (1 รอบของ keys) */
  tempo: number;
  view?: "floor" | "stand";
  /** มุมมองด้านหน้า — แยกไหล่/สะโพกซ้ายขวาออกจากกัน */
  front?: boolean;
  bell?: { at: "h1" | "both"; off: Pt };
  props?: Prop[];
  /** each = ทำทีละข้าง · alternate = สลับซ้ายขวาในครั้งเดียว */
  sides?: "each" | "alternate";
  /** ข้างที่ภาพต้นฉบับวาดไว้ — อีกข้างใช้ภาพกลับด้าน */
  drawnSide?: "left" | "right";
  sideLabels?: { left: string; right: string };
};

export type Joints = {
  head: Pt;
  neck: Pt;
  hip: Pt;
  arm1: [Pt, Pt, Pt];
  arm2: [Pt, Pt, Pt];
  leg1: [Pt, Pt, Pt, Pt];
  leg2: [Pt, Pt, Pt, Pt];
  bell: Pt | null;
};

export const BONES = { torso: 40, upperArm: 19, foreArm: 18.5, thigh: 28, shin: 28, foot: 10, neck: 14 };

const rad = (deg: number) => (deg * Math.PI) / 180;
const polar = (from: Pt, deg: number, length: number): Pt => [from[0] + Math.cos(rad(deg)) * length, from[1] + Math.sin(rad(deg)) * length];

/** หาข้อกลางของแขน/ขาสองท่อน — ปลายที่ไกลเกินเอื้อมถูกดึงเข้ามาแทนการยืดกระดูก */
export function solveJoint(root: Pt, target: Pt, a: number, b: number, bend: 1 | -1): { mid: Pt; end: Pt } {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const raw = Math.hypot(dx, dy) || 0.001;
  const dist = Math.min(Math.max(raw, Math.abs(a - b) + 0.01), a + b - 0.01);
  const ux = dx / raw;
  const uy = dy / raw;
  const along = (a * a - b * b + dist * dist) / (2 * dist);
  const across = Math.sqrt(Math.max(0, a * a - along * along)) * bend;
  return {
    mid: [root[0] + ux * along + uy * across, root[1] + uy * along - ux * across],
    end: [root[0] + ux * dist, root[1] + uy * dist],
  };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPt = (a: Pt, b: Pt, t: number): Pt => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

function mixPose(a: Pose, b: Pose, t: number): Pose {
  const opt = (x?: Pt, y?: Pt) => (x && y ? mixPt(x, y, t) : undefined);
  return {
    hip: mixPt(a.hip, b.hip, t),
    torso: mix(a.torso, b.torso, t),
    head: mix(a.head ?? 0, b.head ?? 0, t),
    h1: mixPt(a.h1, b.h1, t),
    h2: mixPt(a.h2, b.h2, t),
    f1: mixPt(a.f1, b.f1, t),
    f2: mixPt(a.f2, b.f2, t),
    toe1: mix(a.toe1 ?? 0, b.toe1 ?? 0, t),
    toe2: mix(a.toe2 ?? 0, b.toe2 ?? 0, t),
    e1: opt(a.e1, b.e1),
    e2: opt(a.e2, b.e2),
    k1: opt(a.k1, b.k1),
    k2: opt(a.k2, b.k2),
  };
}

/** ท่า ณ เฟส 0..1 ของ 1 ครั้ง */
export function poseAt(spec: MoveFigureSpec, phase: number): Pose {
  const n = spec.keys.length;
  const beats = spec.beats ?? spec.keys.map(() => 1);
  const total = beats.reduce((sum, beat) => sum + beat, 0);
  let at = (((phase % 1) + 1) % 1) * total;
  let i = 0;
  while (i < n - 1 && at >= beats[i]) {
    at -= beats[i];
    i += 1;
  }
  const t = Math.min(1, at / beats[i]);
  return mixPose(spec.keys[i], spec.keys[(i + 1) % n], (1 - Math.cos(Math.PI * t)) / 2);
}

export function jointsOf(spec: MoveFigureSpec, pose: Pose): Joints {
  const neck = polar(pose.hip, pose.torso, BONES.torso);
  const sh = spec.front ? 11 : 0;
  const hp = spec.front ? 6 : 0;
  const limb = (root: Pt, target: Pt, a: number, b: number, bend: 1 | -1, fixed?: Pt): [Pt, Pt, Pt] => {
    if (fixed) return [root, fixed, target];
    const { mid, end } = solveJoint(root, target, a, b, bend);
    return [root, mid, end];
  };
  const arm1 = limb([neck[0] + sh, neck[1]], pose.h1, BONES.upperArm, BONES.foreArm, spec.front ? 1 : -1, pose.e1);
  const arm2 = limb([neck[0] - sh, neck[1]], pose.h2, BONES.upperArm, BONES.foreArm, -1, pose.e2);
  const leg = (dx: number, foot: Pt, toe: number, fixed?: Pt): [Pt, Pt, Pt, Pt] => {
    const [a, b, c] = limb([pose.hip[0] + dx, pose.hip[1]], foot, BONES.thigh, BONES.shin, 1, fixed);
    return [a, b, c, polar(c, toe, BONES.foot)];
  };
  const hands: Pt = spec.bell?.at === "both" ? mixPt(arm1[2], arm2[2], 0.5) : arm1[2];
  return {
    head: polar(neck, pose.torso + (pose.head ?? 0), BONES.neck),
    neck,
    hip: pose.hip,
    arm1,
    arm2,
    leg1: leg(hp, pose.f1, pose.toe1 ?? 0, pose.k1),
    leg2: leg(-hp, pose.f2, pose.toe2 ?? 0, pose.k2),
    bell: spec.bell ? [hands[0] + spec.bell.off[0], hands[1] + spec.bell.off[1]] : null,
  };
}
