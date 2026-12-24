// ท่าต้นแบบของหุ่นสาธิต — วาดเองทั้งหมด ถือ KB ตามอุปกรณ์จริง (8kg ตัวเดียว)
// พื้นอยู่ที่ y = 121 · ดูวิธีคิดข้อต่อใน utils/strengthFigure.ts
import type { MoveFigureSpec, Pose, Pt } from "../utils/strengthFigure";

/** สลับแขนขาด้านใกล้กับด้านไกล — ใช้กับท่าที่ทำสลับข้าง */
const swap = (p: Pose): Pose => ({
  ...p,
  h1: p.h2, h2: p.h1, f1: p.f2, f2: p.f1, toe1: p.toe2, toe2: p.toe1, e1: p.e2, e2: p.e1, k1: p.k2, k2: p.k1,
});
const both = (hand: Pt, foot: Pt, toe = 5) => ({ h1: hand, h2: hand, f1: foot, f2: foot, toe1: toe, toe2: toe });
const mat = [{ kind: "mat" as const }];

const stand: Pose = { hip: [100, 62], torso: -90, ...both([102, 58], [100, 117.8]) };
const lie: Pose = { hip: [98, 114], torso: 180, ...both([90, 117], [128, 116]), e1: [74, 117], e2: [74, 117] };
const bridge: Pose = { hip: [94.5, 98], torso: 156, head: 24, ...both([90, 117], [128, 116]), e1: [74, 117], e2: [74, 117] };
const pushTop: Pose = { hip: [92, 93], torso: -19, ...both([132, 116], [38, 111], 80) };
const pushLow: Pose = { hip: [94, 107], torso: -5, ...both([132, 116], [38, 111], 80) };
const bugHome: Pose = { hip: [100, 114], torso: 180, ...both([62, 78], [128, 86], -80) };
const bugOut: Pose = { ...bugHome, h1: [26, 106], f2: [155, 108] };
const dogHome: Pose = { hip: [84, 90], torso: -10, head: 5, ...both([126, 116], [57, 117], 172) };
const dogOut: Pose = { ...dogHome, h1: [160, 74], f2: [29, 84], toe2: 110 };
const climbA: Pose = { ...pushTop, f2: [100, 110] };

export const strengthFigures: Record<string, MoveFigureSpec> = {
  plank: {
    tempo: 4,
    view: "floor",
    props: mat,
    keys: [
      { hip: [92, 102], torso: -8, ...both([150, 116], [37, 111], 80) },
      { hip: [92, 100.5], torso: -6, ...both([150, 116], [37, 111], 80) },
    ],
  },
  "side-plank": {
    tempo: 4,
    view: "floor",
    props: mat,
    sides: "each",
    drawnSide: "left",
    keys: [
      { hip: [90, 100], torso: -14, e1: [129, 114], h1: [144, 117], h2: [130, 53], f1: [36, 114], f2: [36, 110], toe1: 60, toe2: 40, e2: [130, 72] },
      { hip: [90, 98.5], torso: -12, e1: [129, 114], h1: [144, 117], h2: [130, 53], f1: [36, 114], f2: [36, 110], toe1: 60, toe2: 40, e2: [130, 72] },
    ],
  },
  "dead-bug": { tempo: 6, view: "floor", props: mat, sides: "alternate", keys: [bugHome, bugOut, bugHome, swap(bugOut)] },
  "bird-dog": { tempo: 7, view: "floor", props: mat, sides: "alternate", beats: [1.2, 1, 1, 1.2, 1, 1], keys: [dogHome, dogOut, dogOut, dogHome, swap(dogOut), swap(dogOut)] },
  "bicycle-crunch": {
    tempo: 4,
    view: "floor",
    props: mat,
    sides: "alternate",
    keys: (() => {
      const a: Pose = { hip: [104, 113], torso: 205, head: 22, h1: [55, 86], h2: [55, 86], f1: [114, 88], f2: [156, 98], toe1: -40, toe2: -40 };
      return [a, swap(a)];
    })(),
  },
  crunch: {
    tempo: 3,
    view: "floor",
    props: mat,
    beats: [1.2, 1.8],
    keys: [
      { hip: [98, 114], torso: 180, ...both([44, 104], [128, 116]) },
      { hip: [98, 114], torso: 206, head: 18, ...both([50, 84], [128, 116]) },
    ],
  },
  "reverse-crunch": {
    tempo: 3.5,
    view: "floor",
    props: mat,
    beats: [1.3, 2.2],
    keys: [
      { hip: [100, 114], torso: 180, ...both([92, 117], [134, 92], -40), e1: [76, 117], e2: [76, 117] },
      { hip: [97, 105], torso: 169, head: 11, ...both([92, 117], [104, 70], -80), e1: [76, 117], e2: [76, 117] },
    ],
  },
  "russian-twist": {
    tempo: 3,
    view: "floor",
    props: mat,
    sides: "alternate",
    keys: [
      { hip: [88, 114], torso: -112, ...both([106, 84], [132, 116], -25) },
      { hip: [88, 114], torso: -112, ...both([88, 104], [132, 116], -25) },
      { hip: [88, 114], torso: -112, ...both([106, 84], [132, 116], -25) },
      { hip: [88, 114], torso: -112, ...both([110, 104], [132, 116], -25) },
    ],
  },
  "standing-knee-drive": {
    tempo: 2.2,
    sides: "alternate",
    keys: (() => {
      const up: Pose = { ...stand, h1: [110, 18], h2: [110, 18] };
      const drive: Pose = { ...up, torso: -80, h1: [116, 24], h2: [116, 24], f1: [118, 86], toe1: 30 };
      return [up, drive, up, swap(drive)];
    })(),
  },
  "push-up": { tempo: 3, view: "floor", props: mat, beats: [1.8, 1.2], keys: [pushTop, pushLow] },
  "kb-floor-press": {
    tempo: 3.5,
    view: "floor",
    props: mat,
    sides: "each",
    bell: { at: "h1", off: [8, 7] },
    beats: [1.2, 2.3],
    keys: [
      { hip: [108, 114], torso: 180, e1: [76, 116], h1: [77, 98], e2: [84, 117], h2: [100, 117], f1: [140, 116], f2: [140, 116] },
      { hip: [108, 114], torso: 180, e1: [69, 96], h1: [70, 78], e2: [84, 117], h2: [100, 117], f1: [140, 116], f2: [140, 116] },
    ],
  },
  "pike-push-up": {
    tempo: 3.5,
    props: [{ kind: "bench", x: 138, width: 34, y: 101 }],
    beats: [2, 1.5],
    keys: [
      { hip: [84, 64], torso: 42, ...both([149, 97], [62, 116], 20) },
      { hip: [88, 64], torso: 24, head: 14, ...both([149, 97], [62, 116], 20) },
    ],
  },
  "kb-overhead-press": {
    tempo: 4,
    front: true,
    sides: "each",
    drawnSide: "left",
    bell: { at: "h1", off: [8, 7] },
    beats: [1.4, 2.6],
    keys: [
      { hip: [100, 62], torso: -90, e1: [123, 38], h1: [118, 20], h2: [84, 58], f1: [109, 117], f2: [91, 117], k1: [107.5, 90], k2: [92.5, 90], toe1: 25, toe2: 155 },
      { hip: [100, 62], torso: -90, e1: [114, 3], h1: [112, -16], h2: [84, 58], f1: [109, 117], f2: [91, 117], k1: [107.5, 90], k2: [92.5, 90], toe1: 25, toe2: 155 },
    ],
  },
  "kb-row": {
    tempo: 3.5,
    sides: "each",
    bell: { at: "h1", off: [0, 11] },
    props: [{ kind: "bench", x: 122, width: 44, y: 88 }],
    beats: [1.2, 0.8, 1.5],
    keys: (() => {
      const low: Pose = { hip: [78, 66], torso: -12, h1: [116, 93], h2: [130, 84], f1: [70, 116], f2: [92, 116], toe1: 5, toe2: 5 };
      const top: Pose = { ...low, h1: [101, 70] };
      return [low, top, top];
    })(),
  },
  "inverted-row": {
    tempo: 3.5,
    props: [{ kind: "table", x: 126, width: 60, y: 56 }],
    beats: [1.4, 2.1],
    keys: [
      { hip: [93.5, 104], torso: -9, ...both([130, 62], [38, 113], -70), e1: [132, 80], e2: [132, 80] },
      { hip: [90, 92], torso: -22, ...both([130, 62], [38, 113], -70), e1: [116, 84], e2: [116, 84] },
    ],
  },
  "kb-halo": {
    tempo: 4,
    front: true,
    sides: "each",
    drawnSide: "left",
    sideLabels: { left: "วนทิศที่ 1", right: "วนทิศที่ 2" },
    bell: { at: "both", off: [0, -9] },
    keys: [
      { hip: [100, 62], torso: -90, h1: [104, 22], h2: [96, 22], f1: [109, 117], f2: [91, 117], k1: [107.5, 90], k2: [92.5, 90], toe1: 25, toe2: 155 },
      { hip: [100, 62], torso: -90, h1: [126, 8], h2: [118, 8], f1: [109, 117], f2: [91, 117], k1: [107.5, 90], k2: [92.5, 90], toe1: 25, toe2: 155 },
      { hip: [100, 62], torso: -90, h1: [104, -4], h2: [96, -4], f1: [109, 117], f2: [91, 117], k1: [107.5, 90], k2: [92.5, 90], toe1: 25, toe2: 155 },
      { hip: [100, 62], torso: -90, h1: [82, 8], h2: [74, 8], f1: [109, 117], f2: [91, 117], k1: [107.5, 90], k2: [92.5, 90], toe1: 25, toe2: 155 },
    ],
  },
  "kb-curl": {
    tempo: 3.5,
    bell: { at: "both", off: [0, 11] },
    beats: [1.3, 2.2],
    keys: [
      { ...stand, h1: [108, 57], h2: [108, 57] },
      { ...stand, h1: [117, 32], h2: [117, 32] },
    ],
  },
  "glute-bridge": { tempo: 4.5, view: "floor", props: mat, beats: [1.2, 2, 1.3], keys: [lie, bridge, bridge] },
  "single-leg-glute-bridge": {
    tempo: 4,
    view: "floor",
    props: mat,
    sides: "each",
    beats: [1.2, 1.2, 1.6],
    keys: [
      { ...lie, f2: [126, 87], toe2: -70 },
      { ...bridge, f2: [122, 71], toe2: -70 },
      { ...bridge, f2: [122, 71], toe2: -70 },
    ],
  },
  "kb-rdl": {
    tempo: 5,
    bell: { at: "both", off: [0, 11] },
    beats: [3, 2],
    keys: [
      { ...stand, h1: [106, 58], h2: [106, 58] },
      { hip: [84, 65], torso: -14, ...both([113, 90], [100, 116]) },
    ],
  },
  "kb-deadlift": {
    tempo: 4,
    bell: { at: "both", off: [0, 11] },
    beats: [1.6, 2.4],
    keys: [
      { hip: [78, 84], torso: -33, ...both([107, 99], [94, 116]) },
      { ...stand, hip: [96, 62], h1: [102, 58], h2: [102, 58], f1: [94, 117.8], f2: [94, 117.8] },
    ],
  },
  clamshell: {
    tempo: 3.5,
    view: "floor",
    props: mat,
    sides: "each",
    drawnSide: "left",
    beats: [1.2, 0.8, 1.5],
    keys: (() => {
      const shut: Pose = { hip: [104, 104], torso: 180, e1: [80, 116], h1: [92, 118], e2: [62, 117], h2: [47, 113], k1: [128, 115], k2: [128, 119], f1: [152, 109], f2: [152, 114], toe1: 20, toe2: 20 };
      const open: Pose = { ...shut, k1: [121, 80] };
      return [shut, open, open];
    })(),
  },
  "wall-sit": {
    tempo: 4,
    props: [{ kind: "wall", x: 67, side: "left" }],
    keys: [
      { hip: [77, 88], torso: -90, ...both([97, 80], [105, 116]) },
      { hip: [77, 88], torso: -90, ...both([97, 79], [105, 116]) },
    ],
  },
  "wall-tibialis-raise": {
    tempo: 3,
    props: [{ kind: "wall", x: 67, side: "left" }],
    beats: [1, 0.6, 1.4],
    keys: [
      { hip: [82, 65], torso: -97, ...both([88, 60], [106, 115], 6) },
      { hip: [82, 65], torso: -97, ...both([88, 60], [106, 115], -42) },
      { hip: [82, 65], torso: -97, ...both([88, 60], [106, 115], -42) },
    ],
  },
  "calf-raise": {
    tempo: 3.5,
    props: [{ kind: "wall", x: 134, side: "right" }],
    beats: [1, 0.8, 1.7],
    keys: [
      { hip: [100, 61], torso: -90, ...both([129, 40], [100, 116]) },
      { hip: [102, 51.2], torso: -90, ...both([129, 34], [102, 107], 62) },
      { hip: [102, 51.2], torso: -90, ...both([129, 34], [102, 107], 62) },
    ],
  },
  "kb-goblet-squat": {
    tempo: 4,
    bell: { at: "both", off: [2, 7] },
    beats: [2.4, 1.6],
    keys: [
      { ...stand, h1: [114, 36], h2: [114, 36] },
      { hip: [80, 92], torso: -62, ...both([113, 70], [98, 116]) },
    ],
  },
  "kb-rear-lunge": {
    tempo: 5,
    sides: "alternate",
    bell: { at: "both", off: [2, 7] },
    keys: (() => {
      const up: Pose = { ...stand, hip: [112, 62], h1: [126, 36], h2: [126, 36], f1: [112, 117.8], f2: [112, 117.8] };
      const down: Pose = { ...up, hip: [94, 84], h1: [108, 58], h2: [108, 58], f2: [54, 111], toe2: 70 };
      return [up, down, up, swap(down)];
    })(),
  },
  "kb-suitcase-carry": {
    tempo: 2,
    sides: "each",
    bell: { at: "h1", off: [0, 11] },
    keys: [
      { hip: [100, 63], torso: -90, h1: [101, 59], h2: [114, 52], f1: [116, 114], f2: [82, 113], toe1: -10, toe2: 40 },
      { hip: [100, 63], torso: -90, h1: [101, 59], h2: [88, 54], f1: [82, 113], f2: [116, 114], toe1: 40, toe2: -10 },
    ],
  },
  "mountain-climber": { tempo: 1.6, view: "floor", props: mat, sides: "alternate", keys: [climbA, swap(climbA)] },
  "bodyweight-squat": {
    tempo: 3.5,
    beats: [2, 1.5],
    keys: [
      { ...stand, h1: [128, 36], h2: [128, 36] },
      { hip: [80, 92], torso: -58, ...both([136, 56], [98, 116]) },
    ],
  },
};
