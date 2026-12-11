import { describe, expect, test } from "bun:test";
import { shortStrengthLabel } from "../src/components/StrengthCalendar";
import { clockLabel, goalDistanceKm, parsePlanClock } from "../src/pages/Race";

describe("audit fix helpers", () => {
  test("parsePlanClock and clockLabel handle both M:SS and H:MM:SS", () => {
    expect(parsePlanClock("8:45")).toBe(525);
    expect(parsePlanClock("1:05:30")).toBe(3930);
    expect(parsePlanClock("bad")).toBeNull();
    expect(clockLabel(525)).toBe("8:45");
    expect(clockLabel(3930)).toBe("1:05:30");
  });

  test("goalDistanceKm identifies 21.1K half vs 10K", () => {
    expect(goalDistanceKm({ race_slug: "2027-08-01-21k-half", race_name: "Half Marathon" })).toBeCloseTo(21.0975, 4);
    expect(goalDistanceKm({ race_slug: "2026-07-19-10k", race_name: "Disney 10K" })).toBe(10);
  });

  test("shortStrengthLabel renders compact labels for Micro-strength sets", () => {
    expect(shortStrengthLabel("Micro-strength ชุด A")).toBe("Micro A");
    expect(shortStrengthLabel("Micro-strength ชุด B")).toBe("Micro B");
    expect(shortStrengthLabel("KB Full Body")).toBe("KB Full Bod");
  });
});
