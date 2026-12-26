import { useEffect, useState } from "react";
import type { RouteState } from "../types";

// Canonical 5-destination routes plus backward-compatible aliases for old flat hashes (#home, #/race, etc.).
const ROUTE_MAP: Record<string, RouteState> = {
  "": { route: "today" },
  today: { route: "today" },
  home: { route: "today" },

  plan: { route: "plan", tab: "calendar" },
  "plan/calendar": { route: "plan", tab: "calendar" },
  "plan/race": { route: "plan", tab: "race" },
  calendar: { route: "plan", tab: "calendar" },
  race: { route: "plan", tab: "race" },

  analytics: { route: "analytics", tab: "zone2" },
  "analytics/zone2": { route: "analytics", tab: "zone2" },
  "analytics/load": { route: "analytics", tab: "load" },
  "analytics/trends": { route: "analytics", tab: "trends" },
  "analytics/reports": { route: "analytics", tab: "reports" },
  "analytics/energy": { route: "analytics", tab: "reports" },
  zone2: { route: "analytics", tab: "zone2" },
  load: { route: "analytics", tab: "load" },
  trends: { route: "analytics", tab: "trends" },
  reports: { route: "analytics", tab: "reports" },
  energy: { route: "analytics", tab: "reports" },

  body: { route: "body", tab: "injury" },
  "body/injury": { route: "body", tab: "injury" },
  "body/strength": { route: "body", tab: "strength" },
  "body/fatloss": { route: "body", tab: "fatloss" },
  "body/profile": { route: "body", tab: "profile" },
  injury: { route: "body", tab: "injury" },
  strength: { route: "body", tab: "strength" },
  profile: { route: "body", tab: "profile" },

  log: { route: "log" },
  activities: { route: "log" },
};

/** Parses both canonical (#/plan/race) and legacy (#race, #/race) hash URLs into a primary route and active sub-tab. */
export function parseHashRoute(hash: string): RouteState {
  const clean = hash.trim().replace(/^#\/?/, "").replace(/\/+$/, "").toLowerCase();
  return ROUTE_MAP[clean] ?? { route: "today" };
}

function readRoute(): RouteState {
  return parseHashRoute(window.location.hash);
}

export function useHashRoute(): RouteState {
  const [routeState, setRouteState] = useState<RouteState>(readRoute);

  useEffect(() => {
    const onHash = () => {
      setRouteState(readRoute());
      // เปิดหน้าใหม่ต้องเริ่มบนสุดเสมอ ไม่ค้าง scroll position จากหน้าก่อน
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  return routeState;
}
