// คลังท่า strength ของแผนจริง — ตรงกับ rules/kettlebell-core-strength.md ใน running-results
// (Session A/B/C/D/E) และ Micro-strength ชุด A/B จาก plans/strength-schedule.md
//
// ภาพสาธิตหลักเป็นหุ่นเคลื่อนไหวที่วาดเอง (data/strengthFigures.ts) ครบทุกท่าและถือ KB จริง
// clip = คลิปสั้นจาก Pexels · art() = ลายเส้น Everkinetic (CC BY-SA 4.0) · ที่มาทั้งหมดใน public/media/CREDITS.md
// frames() = รูปจาก yuhonas/free-exercise-db ซึ่ง README เตือนว่าสิทธิ์ของ "รูป" ยังไม่ยืนยัน (Unlicense ครอบเฉพาะ JSON)
// — อย่าเพิ่มท่าใหม่จากคลังนี้
// ท่าที่ dataset ไม่มีรูปให้ frames = null — ไม่ใส่รูปท่าอื่นมาแทน เพราะรูปผิดท่าอันตรายกว่าไม่มีรูป

export type MoveGroup = "core" | "push" | "pull" | "posterior" | "progression";

export type StrengthMove = {
  key: string;
  name: string;
  group: MoveGroup;
  target: string;
  cue: string;
  /** ทำได้ระหว่างหน้าแข้งขวาสถานะ OPEN หรือไม่ (ตาม rules/kettlebell-core-strength.md) */
  shinSafe: boolean;
  /** เหตุผลที่ต้องเลี่ยง/ระวัง — แสดงเมื่อ shinSafe = false */
  warn?: string;
  /** หมายเหตุเวลารูปในคลังไม่ตรงอุปกรณ์จริงของเรา (KB 8kg) */
  imageNote?: string;
  frames: [string, string] | null;
  clip?: { src: string; poster: string };
};

export const MOVE_GROUP_LABEL: Record<MoveGroup, string> = {
  core: "Core / anti-rotation",
  push: "Upper push (ดัน)",
  pull: "Upper pull (ดึง)",
  posterior: "Lower posterior chain (shin-safe)",
  progression: "ท่าเสริม — progression ในอนาคต",
};

const FEDB = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises";
const frames = (dir: string): [string, string] => [`${FEDB}/${dir}/0.jpg`, `${FEDB}/${dir}/1.jpg`];

const MEDIA = `${import.meta.env?.BASE_URL ?? "/"}media`;
const art = (name: string): [string, string] => [`${MEDIA}/${name}-1.png`, `${MEDIA}/${name}-2.png`];
const clip = (name: string) => ({ src: `${MEDIA}/${name}.mp4`, poster: `${MEDIA}/${name}.jpg` });

export const strengthMoves: StrengthMove[] = [
  // ---- Core ----
  {
    key: "plank",
    name: "Plank",
    group: "core",
    target: "Core / anti-extension",
    cue: "ศอกใต้ไหล่ · ก้นไม่ตก ไม่โด่ง · เกร็งก้นกับหน้าท้องพร้อมกัน หายใจปกติ",
    shinSafe: true,
    frames: null,
    clip: clip("plank"),
  },
  {
    key: "side-plank",
    name: "Side Plank (ซ้าย/ขวา)",
    group: "core",
    target: "Core ด้านข้าง / anti-rotation",
    cue: "ศอกใต้ไหล่ · สะโพกยกเป็นเส้นตรงจากหัวถึงส้นเท้า · อย่าให้สะโพกหล่นไปข้างหน้า",
    shinSafe: true,
    frames: art("side-plank"),
  },
  {
    key: "dead-bug",
    name: "Dead Bug",
    group: "core",
    target: "Core deep stabilizer (ปลอดภัยกับหลังล่าง)",
    cue: "หลังล่างแนบพื้นตลอด · ยืดแขน-ขาตรงข้ามพร้อมกันช้าๆ · หลังเริ่มแอ่นเมื่อไหร่คือสุดช่วงแล้ว",
    shinSafe: true,
    frames: frames("Dead_Bug"),
  },
  {
    key: "bird-dog",
    name: "Bird Dog",
    group: "core",
    target: "Core + hip stability (ตรงกับการวิ่ง)",
    cue: "คลาน 4 ขา · ยืดแขนกับขาตรงข้ามจนขนานพื้น ค้าง 1-2 วิ · สะโพกไม่บิด ห้ามแอ่นหลัง",
    shinSafe: true,
    frames: null,
  },
  {
    key: "bicycle-crunch",
    name: "Bicycle Crunch",
    group: "core",
    target: "Core / obliques",
    cue: "ศอกเข้าหาเข่าตรงข้ามช้าๆ · อย่าดึงคอ · หลังล่างแนบพื้น",
    shinSafe: true,
    frames: art("bicycle-crunch"),
  },
  {
    key: "crunch",
    name: "Crunch",
    group: "core",
    target: "หน้าท้องส่วนหน้า",
    cue: "ยกแค่สะบักพ้นพื้น · คางห่างอกหนึ่งกำปั้น ไม่ดึงคอ · หายใจออกตอนขึ้น",
    shinSafe: true,
    frames: null,
    clip: clip("crunch"),
    imageNote: "คนในคลิปยกตัวสูงกว่าที่แนะนำ ของเรายกแค่สะบักพ้นพื้นพอ",
  },
  {
    key: "reverse-crunch",
    name: "Reverse Crunch",
    group: "core",
    target: "หน้าท้องส่วนล่าง",
    cue: "ม้วนก้นขึ้นจากพื้นด้วยหน้าท้อง ไม่เหวี่ยงขา · ลงช้าๆ · หลังล่างไม่แอ่น",
    shinSafe: true,
    frames: art("reverse-crunch"),
  },
  {
    key: "russian-twist",
    name: "Russian Twist (มือเปล่า ส้นเท้าแตะพื้น)",
    group: "core",
    target: "หน้าท้องด้านข้าง / การหมุนลำตัว",
    cue: "เอนหลังเล็กน้อย หลังตรง · หมุนทั้งอก ไม่ใช่แค่แขน · ปวดหลังล่างให้ตั้งตัวตรงขึ้น",
    shinSafe: true,
    frames: null,
  },
  {
    key: "standing-knee-drive",
    name: "ยืนยกเข่าแตะศอก (ไม่กระโดด)",
    group: "core",
    target: "คาร์ดิโอเบา + หน้าท้องด้านข้าง",
    cue: "ยกเข่าหาศอกฝั่งตรงข้าม · วางเท้าเบาเต็มฝ่าเท้า ห้ามกระโดด · เกร็งท้องตอนเข่าขึ้น",
    shinSafe: true,
    frames: null,
  },
  // ---- Upper push ----
  {
    key: "push-up",
    name: "Push-up (ปรับระดับ: มือบนโต๊ะ → พื้น → เท้าสูง)",
    group: "push",
    target: "อก / ไหล่หน้า / ไตรเซป",
    cue: "ลำตัวเป็นแผ่นเดียวกับ plank · ศอกเฉียง ~45° ไม่กางตั้งฉาก · ลงจนอกเกือบแตะ",
    shinSafe: true,
    frames: art("push-up"),
  },
  {
    key: "kb-floor-press",
    name: "KB Floor Press (ข้างเดียวสลับ)",
    group: "push",
    target: "อก / ไตรเซป + core anti-rotation",
    cue: "นอนหงาย ต้นแขนแตะพื้นเบาๆ ทุกครั้ง · อีกมือแนบลำตัวกันตัวบิด",
    shinSafe: true,
    frames: frames("One-Arm_Kettlebell_Floor_Press"),
  },
  {
    key: "pike-push-up",
    name: "Elevated Pike Push-up (มือบนเก้าอี้/ม้านั่งมั่นคง)",
    group: "push",
    target: "ไหล่ด้านหน้า/บน",
    cue: "ก้นชี้ฟ้าเป็นตัว Λ · มือบนเก้าอี้ที่ไม่ขยับ · ลงหัวไปข้างหน้ามือ ไม่ใช่ระหว่างมือ",
    shinSafe: true,
    frames: null,
  },
  {
    key: "kb-overhead-press",
    name: "KB Strict Overhead Press (ยืนนิ่ง ไม่ดันด้วยขา)",
    group: "push",
    target: "ไหล่ / ไตรเซป",
    cue: "เกร็งก้น+ท้องกันแอ่นหลัง · ดันตรงขึ้นจนแขนล็อก · ห้ามย่อขาช่วย",
    shinSafe: true,
    imageNote: "ภาพในคลังเป็นเวอร์ชันดันเฉียงออกข้าง — ของเราดันตรงขึ้นเหนือศีรษะ",
    frames: frames("One-Arm_Kettlebell_Military_Press_To_The_Side"),
  },
  // ---- Upper pull ----
  {
    key: "kb-row",
    name: "KB Single-arm Row (ยันเข่า/โต๊ะ)",
    group: "pull",
    target: "หลังกลาง / lat / ไบเซป",
    cue: "หลังตรงขนานพื้น · ดึงศอกเข้าสะโพก บีบสะบักค้าง 1 วิ · ลำตัวไม่บิดตาม",
    shinSafe: true,
    frames: frames("One-Arm_Kettlebell_Row"),
  },
  {
    key: "inverted-row",
    name: "Inverted Row (ใต้โต๊ะแข็งแรง)",
    group: "pull",
    target: "หลัง / ไบเซป ด้วยน้ำหนักตัว",
    cue: "ตัวตรงเป็น plank กลับหัว · ดึงอกเข้าหาขอบโต๊ะ · เท้าเลื่อนเข้ามาถ้าหนักเกิน",
    shinSafe: true,
    frames: frames("Inverted_Row"),
  },
  {
    key: "kb-halo",
    name: "KB Halo",
    group: "pull",
    target: "ไหล่ / core rotation",
    cue: "ถือ KB คว่ำที่หูจับ วนรอบศีรษะช้าๆ ชิดหัว · ลำตัวนิ่ง ไม่แอ่นหลัง · สลับทิศเท่ากัน",
    shinSafe: true,
    frames: null,
  },
  {
    key: "kb-curl",
    name: "KB Curl (สองมือจับ)",
    group: "pull",
    target: "ไบเซป",
    cue: "ศอกแนบลำตัว · ยกด้วยแขนล้วน ไม่เหวี่ยงสะโพก · ลงช้ากว่าขึ้น",
    shinSafe: true,
    imageNote: "ภาพในคลังเป็นดัมเบล — ของเราจับ KB ตัวเดียวสองมือ",
    frames: frames("Dumbbell_Bicep_Curl"),
  },
  // ---- Lower posterior chain ----
  {
    key: "glute-bridge",
    name: "Glute Bridge (สองขา)",
    group: "posterior",
    target: "Glute / hamstring",
    cue: "ดันผ่านส้นเท้า · บีบก้นค้างบนสุด 2 วิ · อย่าแอ่นหลังแทนการใช้ก้น",
    shinSafe: true,
    frames: frames("Butt_Lift_Bridge"),
  },
  {
    key: "single-leg-glute-bridge",
    name: "Single-leg Glute Bridge",
    group: "posterior",
    target: "Glute ข้างเดียว — แก้ความไม่สมดุลซ้าย-ขวา",
    cue: "ขาลอยงอเข่า 90° · สะโพกสองข้างสูงเท่ากัน ห้ามเอียง · ดันผ่านส้นเท้าข้างที่ยัน",
    shinSafe: true,
    frames: frames("Single_Leg_Glute_Bridge"),
  },
  {
    key: "kb-rdl",
    name: "KB Romanian Deadlift (สองมือ, ลงช้า 3 วิ)",
    group: "posterior",
    target: "Hamstring / glute / หลังล่าง — ตรงกับ stride การวิ่ง",
    cue: "เข่างอเล็กน้อยค้างไว้ · ดันสะโพกไปหลัง KB เลียดขา · รู้สึกตึงหลังต้นขาคือถูก",
    shinSafe: true,
    imageNote: "ภาพในคลังเป็นบาร์เบล — ของเราถือ KB สองมือ ท่วงท่าเดียวกัน",
    frames: frames("Romanian_Deadlift"),
  },
  {
    key: "kb-deadlift",
    name: "KB Deadlift (สองมือ, ยกจากพื้น)",
    group: "posterior",
    target: "Posterior chain รวม",
    cue: "KB อยู่ระหว่างเท้า · ย่อสะโพกลงจับ หลังตรง · ยืนขึ้นด้วยก้น ไม่ใช่หลังล่าง",
    shinSafe: true,
    imageNote: "ภาพในคลังเป็นบาร์เบลท่า sumo — ของเราวาง KB ระหว่างเท้าแทน",
    frames: frames("Sumo_Deadlift"),
  },
  {
    key: "clamshell",
    name: "Clamshell / Side-lying Hip Abduction",
    group: "posterior",
    target: "Glute medius — ตัวคุมสะโพกตอนลงน้ำหนักขาเดียว",
    cue: "นอนตะแคง เข่างอ ส้นเท้าชิดกัน · เปิดเข่าบนขึ้นช้าๆ · สะโพกห้ามหมุนตามไปหลัง",
    shinSafe: true,
    frames: null,
  },
  {
    key: "wall-sit",
    name: "Wall Sit (หลังพิงผนัง หน้าแข้งตั้งฉาก)",
    group: "posterior",
    target: "Quad isometric แบบไม่ต้องงอข้อเท้าลึก",
    cue: "หลังแนบผนัง · เข่า ~90° หน้าแข้งตั้งฉากพื้น · น้ำหนักลงส้นเท้า ไม่ใช่ปลายเท้า",
    shinSafe: true,
    frames: null,
  },
  {
    key: "wall-tibialis-raise",
    name: "Wall Tibialis Raise (หลังพิงผนัง)",
    group: "posterior",
    target: "กล้ามเนื้อหน้าแข้ง — ตัวคุมเท้าตอนลงพื้น",
    cue: "หลังพิงผนัง เท้าห่างผนังราว 1 ช่วงเท้า · ยกปลายเท้าขึ้นโดยส้นติดพื้น · ลงช้าๆ · น้ำหนักตัวล้วน ห้ามเพิ่มโหลด",
    shinSafe: true,
    frames: null,
  },
  {
    key: "calf-raise",
    name: "Bodyweight Calf Raise (มือแตะผนัง)",
    group: "posterior",
    target: "น่อง",
    cue: "มือแตะผนังช่วยทรงตัว · ยกส้นขึ้นสุด ค้างสั้นๆ แล้วลงช้า · น้ำหนักตัวล้วน ห้ามถือ KB",
    shinSafe: true,
    frames: null,
  },
  // ---- ท่าเสริม / ท่าที่ยังห้ามช่วงขาขวา OPEN ----
  {
    key: "kb-goblet-squat",
    name: "KB Goblet Squat",
    group: "progression",
    target: "Quad / hamstring / core",
    cue: "ถือ KB ระดับอก ศอกชิดลำตัว · ลงจนสบายโดยส้นเท้าไม่ลอย",
    shinSafe: false,
    warn: "ท่วงท่าเดียวกับที่ทำให้ปวด 15 ส.ค. และตึง 18 ส.ค. — งดตราบใดที่หน้าแข้งขวายัง OPEN",
    frames: frames("Goblet_Squat"),
  },
  {
    key: "kb-rear-lunge",
    name: "KB Rear Lunge (สลับขา)",
    group: "progression",
    target: "Glute / quad / core ข้างเดียว + balance",
    cue: "ก้าวถอยหลัง เข่าหน้าไม่เลยปลายเท้า · ลดระยะก้าวถ้าขาขวายังตึง",
    shinSafe: false,
    warn: "ห้ามระหว่างหน้าแข้งขวา OPEN — ใส่ได้เมื่อไม่มีอาการต่อเนื่องอย่างน้อย 2 สัปดาห์",
    frames: frames("Dumbbell_Rear_Lunge"),
  },
  {
    key: "kb-suitcase-carry",
    name: "KB Suitcase Carry",
    group: "progression",
    target: "Core anti-lateral-flexion",
    cue: "ถือ KB ข้างเดียว เดินตัวตรง · ไหล่สองข้างระดับเดียวกัน ห้ามเอียงตาม",
    shinSafe: false,
    warn: "เป็นท่าเดิน-ลงน้ำหนักขา — รอจนพ้น OPEN ก่อน",
    imageNote: "ภาพในคลังเป็น farmer's walk สองมือ — ของเราถือข้างเดียวทีละข้าง",
    frames: frames("Farmers_Walk"),
  },
  {
    key: "mountain-climber",
    name: "Mountain Climber",
    group: "progression",
    target: "Core + cardio เบาๆ",
    cue: "ตัว plank · ดึงเข่าเข้าอกสลับเร็ว สะโพกไม่เด้งขึ้นลง",
    shinSafe: false,
    warn: "ปลายเท้ากระแทกพื้นซ้ำๆ — เลี่ยงระหว่างหน้าแข้งขวายังมีอาการ",
    frames: frames("Mountain_Climbers"),
  },
  {
    key: "bodyweight-squat",
    name: "Bodyweight Squat",
    group: "progression",
    target: "ขา / quad โดยรวม",
    cue: "เท้ากว้างเท่าสะโพก · ดันสะโพกไปหลังก่อนงอเข่า · ส้นเท้าติดพื้น",
    shinSafe: false,
    warn: "ลงน้ำหนักขาแบบยืน + งอข้อเท้า — ใส่กลับได้หลังพ้น OPEN",
    frames: frames("Bodyweight_Squat"),
  },
];

/** ช่วงต่ำสุด–สูงสุดของแผน */
export type Range = [number, number];

export type SessionItem = {
  key: string;
  dose: string;
  /** เซตสูงสุดตามแผน — ชุดแบบ circuit ใช้เป็นจำนวนรอบสูงสุด */
  sets: number;
  /** จำนวนครั้ง (ต่อข้าง ถ้าท่านั้นทำทีละข้าง/สลับข้าง) */
  reps?: Range;
  /** วินาทีที่ค้าง */
  hold?: Range;
  // ไม่มีทั้ง reps และ hold = ทำจนเหลือแรงอีก 2-3 ครั้ง (RIR) ผู้เล่นกดจบเอง
};

export type SessionId = "BELLY" | "A" | "B" | "C" | "D" | "E" | "MA" | "MB";

export type StrengthSession = {
  id: SessionId;
  title: string;
  /** ชื่อสั้นบนปุ่มเลือกและใน log */
  short: string;
  format: string;
  /** circuit = วนครบทุกท่าแล้วเริ่มรอบใหม่ · straight = ทำท่าเดียวให้ครบเซตก่อน */
  mode: "circuit" | "straight";
  defaultRounds: number;
  /** วินาทีพักระหว่างท่า — ไม่ระบุ = ค่ากลางของโหมดเล่นตาม */
  moveRest?: number;
  /** true = งดทั้งชุดระหว่างหน้าแข้งขวา OPEN */
  suspended?: string;
  items: SessionItem[];
  finisher?: { note: string; items: SessionItem[] };
};

// ลำดับ/จำนวนครั้งตาม rules/kettlebell-core-strength.md และ plans/strength-schedule.md (running-results)
export const strengthSessions: StrengthSession[] = [
  {
    id: "BELLY",
    title: "ชุดลดพุง — หน้าท้อง + คาร์ดิโอ (ไม่กระโดด ไม่ใช้ KB)",
    short: "ลดพุง",
    format: "circuit 2-4 รอบ · พักสั้น 8 วิ ระหว่างท่า ให้หน้าท้องทำงานต่อเนื่อง",
    mode: "circuit",
    defaultRounds: 2,
    moveRest: 8,
    items: [
      { key: "standing-knee-drive", dose: "15-20 ครั้ง/ข้าง", sets: 4, reps: [15, 20] },
      { key: "crunch", dose: "12-15 ครั้ง", sets: 4, reps: [12, 15] },
      { key: "russian-twist", dose: "10-15 ครั้ง/ข้าง", sets: 4, reps: [10, 15] },
      { key: "reverse-crunch", dose: "8-12 ครั้ง", sets: 4, reps: [8, 12] },
      { key: "bicycle-crunch", dose: "8-12 ครั้ง/ข้าง", sets: 4, reps: [8, 12] },
      { key: "plank", dose: "ค้าง 20-30 วิ", sets: 4, hold: [20, 30] },
    ],
  },
  {
    id: "MA",
    title: "Micro-strength ชุด A (หลังวิ่ง ไม่ใช้ KB)",
    short: "Micro A",
    format: "circuit 1-2 รอบ · รอบละ ~5 นาที",
    mode: "circuit",
    defaultRounds: 2,
    items: [
      { key: "wall-tibialis-raise", dose: "12-15 ครั้ง", sets: 2, reps: [12, 15] },
      { key: "calf-raise", dose: "12-15 ครั้ง", sets: 2, reps: [12, 15] },
      { key: "glute-bridge", dose: "12 ครั้ง", sets: 2, reps: [12, 12] },
      { key: "plank", dose: "ค้าง 30-40 วิ", sets: 2, hold: [30, 40] },
    ],
  },
  {
    id: "MB",
    title: "Micro-strength ชุด B (หลังวิ่ง ไม่ใช้ KB)",
    short: "Micro B",
    format: "circuit 1-2 รอบ · รอบละ ~5 นาที",
    mode: "circuit",
    defaultRounds: 2,
    items: [
      { key: "clamshell", dose: "12-15 ครั้ง/ข้าง", sets: 2, reps: [12, 15] },
      { key: "side-plank", dose: "ค้าง 25-30 วิ/ข้าง", sets: 2, hold: [25, 30] },
      { key: "bird-dog", dose: "8-10 ครั้ง/ข้าง", sets: 2, reps: [8, 10] },
      { key: "push-up", dose: "8-12 ครั้ง", sets: 2, reps: [8, 12] },
    ],
  },
  {
    id: "A",
    title: "Session A — Core (bodyweight ล้วน)",
    short: "A · Core",
    format: "circuit 2-3 รอบ · พัก 20-30 วิ ระหว่างท่า · 60-90 วิ ระหว่างรอบ",
    mode: "circuit",
    defaultRounds: 2,
    items: [
      { key: "plank", dose: "ค้าง 30-45 วิ", sets: 3, hold: [30, 45] },
      { key: "side-plank", dose: "ค้าง 20-30 วิ/ข้าง", sets: 3, hold: [20, 30] },
      { key: "dead-bug", dose: "8-10 ครั้ง/ข้าง", sets: 3, reps: [8, 10] },
      { key: "bird-dog", dose: "8-10 ครั้ง/ข้าง", sets: 3, reps: [8, 10] },
      { key: "glute-bridge", dose: "12-15 ครั้ง", sets: 3, reps: [12, 15] },
    ],
  },
  {
    id: "B",
    title: "Session B — Core + KB 8kg",
    short: "B · Core + KB",
    format: "circuit 1-2 รอบ · พัก 20-30 วิ ระหว่างท่า · 60-90 วิ ระหว่างรอบ",
    mode: "circuit",
    defaultRounds: 1,
    suspended: "งดทั้งชุดระหว่างหน้าแข้งขวาสถานะ OPEN (มี Goblet Squat) — Session D ครอบคลุมงานขาส่วนที่ปลอดภัยแทนแล้ว",
    items: [
      { key: "plank", dose: "ค้าง 20-40 วิ", sets: 2, hold: [20, 40] },
      { key: "dead-bug", dose: "8-10 ครั้ง/ข้าง", sets: 2, reps: [8, 10] },
      { key: "bird-dog", dose: "8-10 ครั้ง/ข้าง", sets: 2, reps: [8, 10] },
      { key: "glute-bridge", dose: "12-15 ครั้ง", sets: 2, reps: [12, 15] },
      { key: "kb-goblet-squat", dose: "6-8 ครั้ง", sets: 2, reps: [6, 8] },
      { key: "kb-deadlift", dose: "6-8 ครั้ง", sets: 2, reps: [6, 8] },
    ],
  },
  {
    id: "C",
    title: "Session C — Upper Push + Core (KB 8kg · ไม่ลงน้ำหนักขาเลย)",
    short: "C · ดัน + Core",
    format: "straight sets · พัก 60-90 วิ ระหว่างเซต · ~30-35 นาที",
    mode: "straight",
    defaultRounds: 3,
    items: [
      { key: "push-up", dose: "3 เซต · RIR 2-3", sets: 3 },
      { key: "kb-floor-press", dose: "3 × 6-10/ข้าง", sets: 3, reps: [6, 10] },
      { key: "pike-push-up", dose: "2-3 × 6-10", sets: 3, reps: [6, 10] },
      { key: "kb-overhead-press", dose: "3 × 5-8/ข้าง", sets: 3, reps: [5, 8] },
      { key: "plank", dose: "3 × ค้าง 40-60 วิ", sets: 3, hold: [40, 60] },
      { key: "dead-bug", dose: "3 × 6-8/ข้าง", sets: 3, reps: [6, 8] },
      { key: "side-plank", dose: "2 × ค้าง 25-40 วิ/ข้าง", sets: 2, hold: [25, 40] },
    ],
  },
  {
    id: "D",
    title: "Session D — Lower Posterior Chain (KB 8kg · shin-safe)",
    short: "D · ก้น + หลังขา",
    format: "straight sets · พัก 60-90 วิ ระหว่างเซต · ~30 นาที",
    mode: "straight",
    defaultRounds: 3,
    items: [
      { key: "glute-bridge", dose: "3 × 12 (ค้างบนสุด 2 วิ)", sets: 3, reps: [12, 12] },
      { key: "single-leg-glute-bridge", dose: "3 × 8-10/ข้าง", sets: 3, reps: [8, 10] },
      { key: "kb-rdl", dose: "3 × 8-12", sets: 3, reps: [8, 12] },
      { key: "kb-deadlift", dose: "3 × 6-10", sets: 3, reps: [6, 10] },
      { key: "clamshell", dose: "3 × 12-15/ข้าง", sets: 3, reps: [12, 15] },
      { key: "bird-dog", dose: "3 × 8-10/ข้าง", sets: 3, reps: [8, 10] },
      { key: "wall-sit", dose: "2 × ค้าง 20-30 วิ", sets: 2, hold: [20, 30] },
    ],
  },
  {
    id: "E",
    title: "Session E — Upper Pull + Metabolic Finisher (KB 8kg)",
    short: "E · ดึง + Finisher",
    format: "straight sets 4 ท่าแรก แล้วปิดท้ายด้วย circuit · ~35 นาที",
    mode: "straight",
    defaultRounds: 3,
    items: [
      { key: "kb-row", dose: "3-4 × 8-12/ข้าง", sets: 4, reps: [8, 12] },
      { key: "inverted-row", dose: "3 เซต · RIR 2-3", sets: 3 },
      { key: "kb-halo", dose: "3 × 6-8/ทิศ", sets: 3, reps: [6, 8] },
      { key: "kb-curl", dose: "2-3 × 10-15", sets: 3, reps: [10, 15] },
    ],
    finisher: {
      note: "Finisher circuit 2-3 รอบ (พัก 45-60 วิ/รอบ): KB Deadlift 8 · KB Single-arm Row 6/ข้าง · Push-up 6-10 · Dead Bug 6-8/ข้าง · Plank 20-30 วิ — คุม HR ไม่เกิน Z3 ต้น",
      items: [
        { key: "kb-deadlift", dose: "8 ครั้ง", sets: 3, reps: [8, 8] },
        { key: "kb-row", dose: "6 ครั้ง/ข้าง", sets: 3, reps: [6, 6] },
        { key: "push-up", dose: "6-10 ครั้ง", sets: 3, reps: [6, 10] },
        { key: "dead-bug", dose: "6-8 ครั้ง/ข้าง", sets: 3, reps: [6, 8] },
        { key: "plank", dose: "ค้าง 20-30 วิ", sets: 3, hold: [20, 30] },
      ],
    },
  },
];

export const movesByKey = new Map(strengthMoves.map((m) => [m.key, m]));
export const sessionsById = new Map(strengthSessions.map((s) => [s.id, s]));

/** ดึงชุดออกจากข้อความแผน เช่น "Session D — สัปดาห์ที่ 2..." หรือ "Micro-strength ชุด A" */
export function sessionIdFromText(...texts: (string | null | undefined)[]): SessionId | null {
  for (const text of texts) {
    if (text?.includes("ชุดลดพุง")) return "BELLY";
    const micro = text?.match(/micro-strength\s*ชุด\s*([AB])/i);
    if (micro) return micro[1].toUpperCase() === "A" ? "MA" : "MB";
    const hit = text?.match(/session\s*([A-E])\b/i);
    if (hit) return hit[1].toUpperCase() as SessionId;
  }
  return null;
}

/** จำนวนรอบที่แผนวันนั้นระบุ เช่น "W52 **2 รอบ (~10 นาที)**" → 2 */
export function roundsFromText(text: string | null | undefined): number | null {
  const hit = text?.match(/(\d)\s*รอบ/);
  const n = hit ? Number(hit[1]) : 0;
  return n >= 1 && n <= 4 ? n : null;
}
