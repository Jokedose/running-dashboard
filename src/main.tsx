import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Session } from "@supabase/supabase-js";
import { Box, CircularProgress, CssBaseline, ThemeProvider } from "@mui/material";
import { CalendarRange, ClipboardList, HeartPulse, Home as HomeIcon, TrendingUp } from "lucide-react";
import { EmptyState } from "./components/EmptyState";
import { Layout } from "./components/Layout";
import { Login } from "./components/Login";
import { SubTabBar, type SubTabOption } from "./components/SubTabBar";
import { supabase, supabaseConfigured } from "./supabase";
import type {
  AnalyticsTab,
  BodyComposition,
  BodyTab,
  DailyReadiness,
  DashboardData,
  EnergyWeek,
  GearMileage,
  InjuryStatus,
  LoadState,
  MonthlySummary,
  NavItem,
  PlanTab,
  RaceGoal,
  RaceReadiness,
  ReadinessGateRule,
  RunLog,
  RunnerProfile,
  SessionCriteria,
  StrengthPlan,
  TrainingPhase,
  TrainingLoadDay,
  IntensityWeek,
  TrainingPlan,
  WeeklySummary,
} from "./types";
import { emptyData } from "./utils/data";
import { buildDemoData } from "./data/demoData";
import { useHashRoute } from "./hooks/useHashRoute";
import { theme } from "./theme";
import "./styles.css";

const navItems: NavItem[] = [
  { key: "today", label: "Today", icon: HomeIcon },
  { key: "plan", label: "Plan", icon: CalendarRange },
  { key: "analytics", label: "Analytics", icon: TrendingUp },
  { key: "body", label: "Body", icon: HeartPulse },
  { key: "log", label: "Log", icon: ClipboardList },
];

const PLAN_TABS: SubTabOption<PlanTab>[] = [
  { key: "calendar", label: "Calendar", href: "#/plan/calendar" },
  { key: "race", label: "Race", href: "#/plan/race" },
];

const ANALYTICS_TABS: SubTabOption<AnalyticsTab>[] = [
  { key: "zone2", label: "Zone 2", href: "#/analytics/zone2" },
  { key: "load", label: "Load", href: "#/analytics/load" },
  { key: "trends", label: "Trends", href: "#/analytics/trends" },
  { key: "reports", label: "Reports", href: "#/analytics/reports" },
];

const BODY_TABS: SubTabOption<BodyTab>[] = [
  { key: "injury", label: "Injury", href: "#/body/injury" },
  { key: "strength", label: "Strength", href: "#/body/strength" },
  { key: "fatloss", label: "Fat loss", href: "#/body/fatloss" },
  { key: "profile", label: "Profile", href: "#/body/profile" },
];

const PAGE_LOADING = <div className="empty-state">กำลังโหลดหน้า...</div>;

function HubShell<T extends string>({
  tabs,
  activeTab,
  ariaLabel,
  children,
}: {
  tabs: readonly SubTabOption<T>[];
  activeTab: T;
  ariaLabel: string;
  children: ReactNode;
}) {
  return (
    <div className="hub-view">
      <SubTabBar tabs={tabs} activeTab={activeTab} ariaLabel={ariaLabel} />
      <Suspense fallback={PAGE_LOADING}>{children}</Suspense>
    </div>
  );
}

const Activities = lazy(() => import("./pages/Activities").then((module) => ({ default: module.Activities })));
const Calendar = lazy(() => import("./pages/Calendar").then((module) => ({ default: module.Calendar })));
const Home = lazy(() => import("./pages/Home").then((module) => ({ default: module.Home })));
const Race = lazy(() => import("./pages/Race").then((module) => ({ default: module.Race })));
const Reports = lazy(() => import("./pages/Reports").then((module) => ({ default: module.Reports })));
const Trends = lazy(() => import("./pages/Trends").then((module) => ({ default: module.Trends })));
const Zone2 = lazy(() => import("./pages/Zone2").then((module) => ({ default: module.Zone2 })));
const Profile = lazy(() => import("./pages/Profile").then((module) => ({ default: module.Profile })));
const FatLoss = lazy(() => import("./pages/FatLoss").then((module) => ({ default: module.FatLoss })));
const Load = lazy(() => import("./pages/Load").then((module) => ({ default: module.Load })));
const Injury = lazy(() => import("./pages/Injury").then((module) => ({ default: module.Injury })));
const Strength = lazy(() => import("./pages/Strength").then((module) => ({ default: module.Strength })));

function LoadingScreen({ label }: { label: string }) {
  return (
    <main className="login-shell">
      <Box sx={{ display: "grid", placeItems: "center", gap: 1.5 }}>
        <CircularProgress size={28} />
        {label}
      </Box>
    </main>
  );
}

const DATA_STALE_MS = 30 * 60 * 1000; // re-fetch หลัง 30 นาที
const DATA_QUERY_LIMIT = 2000; // personal dashboard guardrail; increase with pagination when history exceeds this

function App() {
  const { route, tab } = useHashRoute();
  const [session, setSession] = useState<Session | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [data, setData] = useState<DashboardData>(emptyData);
  const [loadState, setLoadState] = useState<LoadState>("idle");
  const [loading, setLoading] = useState(true);
  const tokenRef = useRef<string | null>(null);
  const lastFetchRef = useRef<number>(0);

  async function fetchData() {
    const isBackground = lastFetchRef.current > 0;
    if (!isBackground) setLoadState("loading");
    try {
      const [daily, runs, weekly, gear, race, plan, strengthPlan, body, monthly, injuries, raceGoals, profile, criteria, gateRules, phases, trainingLoad, intensity, energy] = await Promise.all([
      supabase.from("daily_readiness").select("*").order("log_date", { ascending: false }).limit(DATA_QUERY_LIMIT),
      supabase.from("run_logs").select("*").order("run_date", { ascending: false }).limit(DATA_QUERY_LIMIT),
      supabase.from("weekly_summaries").select("*").order("week_id", { ascending: false }).limit(DATA_QUERY_LIMIT),
      supabase.from("gear_mileage").select("*").order("shoe_slug", { ascending: true }).limit(DATA_QUERY_LIMIT),
      supabase.from("race_readiness").select("*").order("race_date", { ascending: false }).limit(DATA_QUERY_LIMIT),
      supabase.from("training_plan").select("*").order("plan_date", { ascending: false }).limit(DATA_QUERY_LIMIT),
      supabase.from("strength_plan").select("*").order("plan_date", { ascending: false }).limit(DATA_QUERY_LIMIT),
      supabase.from("body_composition").select("*").order("measured_date", { ascending: false }).limit(DATA_QUERY_LIMIT),
      supabase.from("monthly_summaries").select("*").order("month", { ascending: false }).limit(DATA_QUERY_LIMIT),
      supabase.from("injury_status").select("*").order("last_updated_date", { ascending: false }).limit(DATA_QUERY_LIMIT),
      supabase.from("race_goals").select("*").order("race_date", { ascending: false }).limit(DATA_QUERY_LIMIT),
      supabase.from("runner_profile").select("*").limit(1),
      supabase.from("session_criteria").select("*").order("session_kind", { ascending: true }).limit(DATA_QUERY_LIMIT),
      supabase.from("readiness_gate_rules").select("*").order("rule_order", { ascending: true }).limit(DATA_QUERY_LIMIT),
      supabase.from("training_phases").select("*").order("sort_order", { ascending: true }).limit(DATA_QUERY_LIMIT),
      supabase.from("training_load_daily").select("*").order("day", { ascending: false }).limit(DATA_QUERY_LIMIT),
      supabase.from("intensity_distribution_weekly").select("*").order("iso_week", { ascending: false }).limit(DATA_QUERY_LIMIT),
      supabase.from("energy_weekly").select("*").order("iso_week", { ascending: false }).limit(DATA_QUERY_LIMIT),
      ]);
    // hard-fail เฉพาะข้อมูลแกนหลัก — ตารางอื่น error ให้ degrade เป็นค่าว่างแทนที่จะบล็อกทั้งแอป
      if (daily.error || runs.error) {
        if (!isBackground) setLoadState("error");
        else console.warn("Background dashboard refresh failed", daily.error ?? runs.error);
        return;
      }
      const softErrors = [
        ["weekly_summaries", weekly.error],
        ["gear_mileage", gear.error],
        ["race_readiness", race.error],
        ["training_plan", plan.error],
        ["strength_plan", strengthPlan.error],
        ["body_composition", body.error],
        ["monthly_summaries", monthly.error],
        ["injury_status", injuries.error],
        ["race_goals", raceGoals.error],
        ["runner_profile", profile.error],
        ["session_criteria", criteria.error],
        ["readiness_gate_rules", gateRules.error],
        ["training_phases", phases.error],
        ["training_load_daily", trainingLoad.error],
        ["intensity_distribution_weekly", intensity.error],
        // soft error เท่านั้น: ฐานที่ยังไม่ได้ apply migration 013 ต้องเปิดแอปได้อยู่
        // แค่แท็บพลังงานว่าง ไม่ใช่ทั้งแดชบอร์ดดับ
        ["energy_weekly", energy.error],
      ].filter((entry) => Boolean(entry[1]));
      if (softErrors.length) console.warn("Optional dashboard data failed to load", softErrors.map(([table, error]) => ({ table, error })));
      lastFetchRef.current = Date.now();
      setData({
      daily: ((daily.data ?? []) as DailyReadiness[]).slice().reverse(),
      runs: ((runs.data ?? []) as RunLog[]).slice().reverse(),
      weekly: ((weekly.data ?? []) as WeeklySummary[]).slice().reverse(),
      gear: (gear.data ?? []) as GearMileage[],
      races: (race.data ?? []) as RaceReadiness[],
      plan: plan.error ? [] : ((plan.data ?? []) as TrainingPlan[]).slice().reverse(),
      strengthPlan: strengthPlan.error ? [] : ((strengthPlan.data ?? []) as StrengthPlan[]).slice().reverse(),
      body: body.error ? [] : ((body.data ?? []) as BodyComposition[]).slice().reverse(),
      monthly: monthly.error ? [] : ((monthly.data ?? []) as MonthlySummary[]).slice().reverse(),
      injuries: injuries.error ? [] : ((injuries.data ?? []) as InjuryStatus[]),
      raceGoals: raceGoals.error ? [] : ((raceGoals.data ?? []) as RaceGoal[]).slice().reverse(),
      profile: profile.error ? null : (((profile.data ?? [])[0] as RunnerProfile | undefined) ?? null),
      criteria: criteria.error ? [] : ((criteria.data ?? []) as SessionCriteria[]),
      gateRules: gateRules.error ? [] : ((gateRules.data ?? []) as ReadinessGateRule[]),
      phases: phases.error ? [] : ((phases.data ?? []) as TrainingPhase[]),
      trainingLoad: trainingLoad.error ? [] : ((trainingLoad.data ?? []) as TrainingLoadDay[]).slice().reverse(),
      intensity: intensity.error ? [] : ((intensity.data ?? []) as IntensityWeek[]).slice().reverse(),
      energy: energy.error ? [] : ((energy.data ?? []) as EnergyWeek[]).slice().reverse(),
      });
      setLoadState("ready");
    } catch {
      if (!isBackground) setLoadState("error");
    }
  }

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(async ({ data: sessionData }) => {
      // validate session กับ server ทุกครั้งที่ refresh (getSession อ่านแค่ localStorage)
      // ถ้า session ถูก revoke/หมดอายุ → ล้างเฉพาะเครื่องนี้ (scope local ไม่แตะเครื่องอื่น)
      if (sessionData.session) {
        const { error } = await supabase.auth.getUser();
        if (error) {
          await supabase.auth.signOut({ scope: "local" });
          tokenRef.current = null;
          setSession(null);
          setLoading(false);
          return;
        }
      }
      tokenRef.current = sessionData.session?.access_token ?? null;
      setSession(sessionData.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const newToken = nextSession?.access_token ?? null;
      // อัพเดท session เฉพาะเมื่อ token เปลี่ยนจริง (ไม่ใช่แค่ object reference ใหม่)
      if (newToken !== tokenRef.current) {
        tokenRef.current = newToken;
        setSession(nextSession);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;

  // auth guard: เช็ค user ทุก 15 นาที + ทุกครั้ง tab focus
  useEffect(() => {
    if (!userId) return;

    async function checkUser() {
      const { error } = await supabase.auth.getUser();
      if (error) await supabase.auth.signOut({ scope: "local" });
    }

    const interval = setInterval(checkUser, 15 * 60 * 1000);

    function onVisibility() {
      if (document.visibilityState !== "visible") return;
      checkUser();
      // re-fetch ข้อมูลเฉพาะเมื่อ stale
      if (Date.now() - lastFetchRef.current > DATA_STALE_MS) fetchData();
    }
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [userId]);

  // fetch ครั้งแรกเมื่อ login หรือสลับผู้ใช้ (token refresh ของ user เดิมไม่ reset/ยิงซ้ำ)
  useEffect(() => {
    if (!userId) {
      setData(emptyData);
      setLoadState("idle");
      lastFetchRef.current = 0;
      return;
    }
    fetchData();
  }, [userId]);

  const allowDemo = !supabaseConfigured || import.meta.env.DEV;
  const isDemo = demoMode && !session;
  const demoData = useMemo(() => (isDemo ? buildDemoData() : null), [isDemo]);
  const activeData = demoData ?? data;
  const activeLoadState: LoadState = isDemo ? "ready" : loadState;

  const hasData = Boolean(
    activeData.daily.length ||
      activeData.runs.length ||
      activeData.weekly.length ||
      activeData.gear.length ||
      activeData.races.length ||
      activeData.plan.length ||
      activeData.body.length,
  );

  const page = useMemo(() => {
    if (!hasData && activeLoadState === "ready") return <EmptyState />;
    if (route === "plan") {
      const activeTab: PlanTab = tab === "race" ? "race" : "calendar";
      return (
        <HubShell tabs={PLAN_TABS} activeTab={activeTab} ariaLabel="Plan sections">
          {activeTab === "race" ? <Race data={activeData} /> : <Calendar data={activeData} />}
        </HubShell>
      );
    }
    if (route === "analytics") {
      const activeTab: AnalyticsTab =
        tab === "load" || tab === "trends" || tab === "reports" ? tab : "zone2";
      return (
        <HubShell tabs={ANALYTICS_TABS} activeTab={activeTab} ariaLabel="Analytics sections">
          {activeTab === "load" ? (
            <Load data={activeData} />
          ) : activeTab === "trends" ? (
            <Trends data={activeData} />
          ) : activeTab === "reports" ? (
            <Reports data={activeData} />
          ) : (
            <Zone2 data={activeData} />
          )}
        </HubShell>
      );
    }
    if (route === "body") {
      const activeTab: BodyTab =
        tab === "strength" || tab === "fatloss" || tab === "profile" ? tab : "injury";
      return (
        <HubShell tabs={BODY_TABS} activeTab={activeTab} ariaLabel="Body sections">
          {activeTab === "strength" ? (
            <Strength data={activeData} />
          ) : activeTab === "fatloss" ? (
            <FatLoss data={activeData} />
          ) : activeTab === "profile" ? (
            <Profile data={activeData} onSaved={isDemo ? () => {} : fetchData} readOnly={isDemo} />
          ) : (
            <Injury data={activeData} />
          )}
        </HubShell>
      );
    }
    if (route === "log") {
      return <Suspense fallback={PAGE_LOADING}><Activities data={activeData} /></Suspense>;
    }
    return <Suspense fallback={PAGE_LOADING}><Home data={activeData} /></Suspense>;
  }, [activeData, activeLoadState, hasData, isDemo, route, tab]);

  if (loading) return <LoadingScreen label="กำลังโหลด..." />;
  if (!session && !isDemo) {
    return <Login onDemoLogin={allowDemo ? () => setDemoMode(true) : undefined} />;
  }
  if (!isDemo && (loadState === "loading" || (Boolean(session) && loadState === "idle"))) {
    return <LoadingScreen label="กำลังโหลดแดชบอร์ด..." />;
  }
  if (!isDemo && loadState === "error") {
    return <main className="login-shell">อ่านข้อมูลจาก Supabase ไม่สำเร็จ ตรวจ RLS และสิทธิ์ของตาราง</main>;
  }

  return (
    <Layout
      session={session}
      route={route}
      navItems={navItems}
      demoMode={isDemo}
      onLogout={isDemo ? () => setDemoMode(false) : () => supabase.auth.signOut({ scope: "local" })}
    >
      {page}
    </Layout>
  );
}

createRoot(document.getElementById("root")!).render(
  <ThemeProvider theme={theme}>
    <CssBaseline />
    <App />
  </ThemeProvider>,
);
