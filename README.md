# 📊 Running Dashboard

Personal running dashboard for tracking 10K training — built with Vite + React, deployed on GitHub Pages.

🔗 **Live:** [jokedose.github.io/running-dashboard](https://jokedose.github.io/running-dashboard/)

---

## Pages

| Page | Content |
| --- | --- |
| **Plan** | Strength-only calendar during the 8-week pre-running block (running plans paused) |
| **Today** | Daily readiness — Recovery, HRV, Sleep, Load ratio, session recommendation |
| **Calendar** | Training plan schedule + session status |
| **Race** | Race readiness score, 10K projection chart, strengths/risks |
| **Zone 2** | Zone 2 analysis — drift, decoupling, sweet spot |
| **Reports** | Weekly and monthly rollups, plus an energy tab — net training kcal, TDEE, intake target, burn vs actual weight |
| **Trends** | Long-term trend charts — pace, HR, Z2% |
| **Load** | Training load — acute/chronic ratio, HR strain |
| **Injury** | Active injury status (source of truth: `injury_status` table) + pain history from run logs |
| **Strength** | Plan adherence (this week, streak, 8-week planned vs done) + kettlebell routine and exercise reference |
| **Gear** | Shoe mileage tracker |
| **Body** | Body composition — weight, fat %, muscle mass |
| **Activities** | Run logs — distance, pace, HR, Z2%, drift |

---

## Data

Read-only Supabase client (plus authenticated manual body-composition entry). Tables synced from external repos (run logs, training plan, `injury_status`) or recorded in `body_composition`. RLS: read-own, authenticated.

---

## Tech Stack

React 19 · Vite 7 · MUI v9 · Recharts v3 · Supabase · GitHub Pages

---

## Develop

```bash
bun install
bun run dev        # vite dev server
bun run build      # tsc -b + vite build
bun run typecheck  # tsc -b
```
