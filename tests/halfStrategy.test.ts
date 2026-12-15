import { describe, expect, test } from "bun:test";
import {
  HALF_KM,
  cutoffBufferMin,
  fuelTimeline,
  parsePace,
  projectAll,
  projectHalf,
  type HalfInputs,
} from "../src/utils/halfStrategy";

const base: HalfInputs = { runPaceSec: 675, walkPaceSec: 900, heatPct: 0, hrWalkEveryKm: 2, hrWalkSec: 45 };

describe("projectHalf", () => {
  test("continuous is distance x pace", () => {
    const p = projectHalf("continuous", base);
    expect(p.finishSec).toBeCloseTo(HALF_KM * 675, 6);
    expect(p.walkSec).toBe(0);
  });

  test("run/walk is slower than continuous and 4:1 slower than 9:1", () => {
    const [cont, rw91, rw41] = projectAll(base);
    expect(rw91.finishSec).toBeGreaterThan(cont.finishSec);
    expect(rw41.finishSec).toBeGreaterThan(rw91.finishSec);
  });

  test("4:1 matches hand arithmetic for whole cycles", () => {
    // 1 km at run 600 / walk 900: 4 min run = 0.4 km, 1 min walk = 0.0667 km.
    const p = projectHalf("rw41", { ...base, runPaceSec: 600 }, 0.4 + 60 / 900);
    expect(p.finishSec).toBeCloseTo(300, 6);
    expect(p.walkSec).toBeCloseTo(60, 6);
  });

  test("HR-triggered adds a fixed cost per break", () => {
    const p = projectHalf("hr", base);
    const breaks = Math.floor(HALF_KM / 2); // 10
    expect(p.finishSec).toBeCloseTo(HALF_KM * 675 + breaks * 45 * (1 - 675 / 900), 6);
    expect(p.walkSec).toBe(breaks * 45);
  });

  test("heat slows only the running part", () => {
    const cool = projectHalf("continuous", base).finishSec;
    const hot = projectHalf("continuous", { ...base, heatPct: 5 }).finishSec;
    expect(hot / cool).toBeCloseTo(1.05, 6);
  });

  test("rejects a zero pace instead of returning Infinity", () => {
    expect(() => projectHalf("continuous", { ...base, runPaceSec: 0 })).toThrow();
  });

  test("today's easy pace with 4:1 lands ~10 min over a 4:00 cut-off", () => {
    // 4 min @ 11:15 + 1 min @ 15:00 = 0.422 km per 5 min -> 11:50/km average.
    const p = projectHalf("rw41", base);
    expect(p.avgPaceSec).toBeCloseTo(710.5, 0);
    expect(cutoffBufferMin(p.finishSec, 240)).toBeCloseTo(-9.8, 0);
  });
});

describe("fuelTimeline", () => {
  test("stops every 35 min, none in the last 5 min", () => {
    const stops = fuelTimeline(240 * 60, (240 * 60) / HALF_KM, 35);
    expect(stops.map((s) => s.atMin)).toEqual([35, 70, 105, 140, 175, 210]);
    expect(stops[0].item).toContain("น้ำ");
    expect(stops[1].item).toContain("เจล");
    expect(stops.at(-1)!.atKm).toBeLessThan(HALF_KM);
  });

  test("a short race gets no stops", () => {
    expect(fuelTimeline(30 * 60, 600)).toEqual([]);
  });
});

describe("parsePace", () => {
  test("accepts mm:ss with or without /km", () => {
    expect(parsePace("11:15")).toBe(675);
    expect(parsePace(" 9:05/km ")).toBe(545);
  });
  test("rejects junk", () => {
    expect(parsePace("11:75")).toBeNull();
    expect(parsePace("abc")).toBeNull();
    expect(parsePace("0:00")).toBeNull();
  });
});
