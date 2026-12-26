import { describe, expect, test } from "bun:test";
import { parseHashRoute } from "../src/hooks/useHashRoute";

describe("parseHashRoute", () => {
  test("resolves empty, root, and primary routes with defaults", () => {
    expect(parseHashRoute("")).toEqual({ route: "today" });
    expect(parseHashRoute("#")).toEqual({ route: "today" });
    expect(parseHashRoute("#/")).toEqual({ route: "today" });
    expect(parseHashRoute("#/today")).toEqual({ route: "today" });
    expect(parseHashRoute("#/plan")).toEqual({ route: "plan", tab: "calendar" });
    expect(parseHashRoute("#/analytics")).toEqual({ route: "analytics", tab: "zone2" });
    expect(parseHashRoute("#/body")).toEqual({ route: "body", tab: "injury" });
    expect(parseHashRoute("#/log")).toEqual({ route: "log" });
  });

  test("resolves canonical sub-tab routes", () => {
    expect(parseHashRoute("#/plan/calendar")).toEqual({ route: "plan", tab: "calendar" });
    expect(parseHashRoute("#/plan/race")).toEqual({ route: "plan", tab: "race" });
    expect(parseHashRoute("#/analytics/zone2")).toEqual({ route: "analytics", tab: "zone2" });
    expect(parseHashRoute("#/analytics/load")).toEqual({ route: "analytics", tab: "load" });
    expect(parseHashRoute("#/analytics/trends")).toEqual({ route: "analytics", tab: "trends" });
    expect(parseHashRoute("#/analytics/reports")).toEqual({ route: "analytics", tab: "reports" });
    expect(parseHashRoute("#/body/injury")).toEqual({ route: "body", tab: "injury" });
    expect(parseHashRoute("#/body/strength")).toEqual({ route: "body", tab: "strength" });
    expect(parseHashRoute("#/body/fatloss")).toEqual({ route: "body", tab: "fatloss" });
    expect(parseHashRoute("#/body/profile")).toEqual({ route: "body", tab: "profile" });
  });

  test("preserves backward compatibility for all legacy flat hash routes", () => {
    expect(parseHashRoute("#home")).toEqual({ route: "today" });
    expect(parseHashRoute("#/home")).toEqual({ route: "today" });

    expect(parseHashRoute("#calendar")).toEqual({ route: "plan", tab: "calendar" });
    expect(parseHashRoute("#/calendar")).toEqual({ route: "plan", tab: "calendar" });
    expect(parseHashRoute("#race")).toEqual({ route: "plan", tab: "race" });
    expect(parseHashRoute("#/race")).toEqual({ route: "plan", tab: "race" });

    expect(parseHashRoute("#zone2")).toEqual({ route: "analytics", tab: "zone2" });
    expect(parseHashRoute("#/zone2")).toEqual({ route: "analytics", tab: "zone2" });
    expect(parseHashRoute("#load")).toEqual({ route: "analytics", tab: "load" });
    expect(parseHashRoute("#/load")).toEqual({ route: "analytics", tab: "load" });
    expect(parseHashRoute("#trends")).toEqual({ route: "analytics", tab: "trends" });
    expect(parseHashRoute("#/trends")).toEqual({ route: "analytics", tab: "trends" });
    expect(parseHashRoute("#reports")).toEqual({ route: "analytics", tab: "reports" });
    expect(parseHashRoute("#/reports")).toEqual({ route: "analytics", tab: "reports" });
    expect(parseHashRoute("#energy")).toEqual({ route: "analytics", tab: "reports" });
    expect(parseHashRoute("#/energy")).toEqual({ route: "analytics", tab: "reports" });

    expect(parseHashRoute("#injury")).toEqual({ route: "body", tab: "injury" });
    expect(parseHashRoute("#/injury")).toEqual({ route: "body", tab: "injury" });
    expect(parseHashRoute("#strength")).toEqual({ route: "body", tab: "strength" });
    expect(parseHashRoute("#/strength")).toEqual({ route: "body", tab: "strength" });
    expect(parseHashRoute("#profile")).toEqual({ route: "body", tab: "profile" });
    expect(parseHashRoute("#/profile")).toEqual({ route: "body", tab: "profile" });

    expect(parseHashRoute("#activities")).toEqual({ route: "log" });
    expect(parseHashRoute("#/activities")).toEqual({ route: "log" });
  });

  test("normalizes trailing slashes, casing, and unknown hashes", () => {
    expect(parseHashRoute("#/Race/")).toEqual({ route: "plan", tab: "race" });
    expect(parseHashRoute("#/unknown")).toEqual({ route: "today" });
  });
});
