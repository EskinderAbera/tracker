# Overload – Personal Gym Tracker

A frontend-only gym tracker for progressive overload, body-weight bulking and nutrition.
Built with React + TypeScript + Vite + Tailwind CSS + Recharts. All data lives in your
browser's `localStorage`. There is no backend, no account and no API key.

## Features

- **Dashboard**: today's workout (from your local date), summary cards, a body-weight trend toward your target, the weekly schedule, today's nutrition and recent workouts.
- **Workout Program**: your Push A / Pull A / Legs A / Upper B / Legs B split comes pre-loaded. You can edit, add, delete and reorder exercises and workout days, and assign days to weekdays.
- **Active Workout**:
  - Large inputs for weight, reps or seconds, and RIR on every set
  - Add or remove sets, mark warm-up sets, skip an exercise, add notes
  - Rest timer with a sound and vibration when it ends, plus an elapsed-workout timer
  - Live PR detection while you log
  - The whole workout is saved continuously, so a page refresh loses nothing
- **Double-progression engine** (`src/services/progressiveOverload/engine.ts`): compares your last session with the one before it and recommends one of: increase weight, increase reps, maintain, reduce weight, or performance improved. Recommendations **never** change your working weight on their own. You accept or reject each one.
- **History**: every session with its duration, sets, reps, volume, notes and PR badges. You can delete sessions or export them to CSV.
- **Exercise Progress**: charts for working weight, total reps, estimated 1RM (Epley formula, compound lifts only) and weekly working sets per muscle group.
- **Body Weight & Nutrition**:
  - Daily weigh-ins with a 7-day average and weekly gain rate (from a regression) compared with your 0.15–0.3 kg/week target
  - Weight gained, weight remaining and an estimated time to your goal
  - Calorie and macro logging, with a protein target of body weight × a g/kg multiplier
- **Personal Records**: heaviest weight, reps at the top weight, estimated 1RM, and longest Farmer's Carry or Dead Hang. Warm-up sets never count.
- **Settings**: profile, kg or lb, dark or light theme, rest timer, protein multiplier, weight increments and gain-rate targets. Also JSON export and import, CSV export, and reset (with confirmation).

### How weights are interpreted
| Load type | Meaning |
|---|---|
| Barbell | Total weight **including the bar** |
| Per hand | One dumbbell or cable handle |
| Machine / stack | Stack total |
| Bodyweight | Added load (0 = bodyweight) |

Unilateral exercises (lunges, single-arm rows) record reps **per side**. Timed exercises
(Farmer's Carry, Dead Hang) record **seconds** and are left out of tonnage volume.

## Getting started

Requires Node.js 20.19+ (or 22+).

```bash
npm install
npm run dev        # start the dev server at http://localhost:5173
npm test           # unit tests for the progression engine, PRs and storage
npm run build      # type-check and build for production into dist/
npm run preview    # serve the production build locally
```

## Deployment

The build uses a relative base path (`base: './'`) and hash routing (`/#/history`), so the
same `dist/` folder works on any static host without rewrite rules.

### GitHub Pages
1. Push the project to a GitHub repository on the `main` branch.
2. In the repository, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) tests, builds and deploys on every push to `main`.
   The site appears at `https://<user>.github.io/<repo>/`.

### Vercel
1. Import the repository at vercel.com → **Add New → Project**.
2. Vercel detects Vite. `vercel.json` sets build command `npm run build` and output `dist`.
3. Click **Deploy**. Or use the CLI: `npx vercel --prod`.

### Netlify
1. At app.netlify.com, choose **Add new site → Import an existing project** and pick the repository.
2. `netlify.toml` already sets build command `npm run build` and publish directory `dist`.
3. Click **Deploy**. Or drag the `dist/` folder onto Netlify Drop.

## Data & backup

- Data is stored under versioned keys `gymtracker:v1:*`. Corrupted entries are reset to defaults, and a backup copy is kept under `gymtracker:corrupt:*`.
- Data stays in **one browser on one device**. Use **Settings → Export JSON** regularly, and **Import JSON** to restore it or move it to another device.

## Project structure

```
src/
  components/{layout,dashboard,workout,exercises,charts,common}
  pages/                 one file per route
  hooks/                 app store (context + persistence), derived data, timers
  services/
    storage/             versioned localStorage, validation, migration hook
    progressiveOverload/ double-progression engine (pure functions)
    analytics/           working sets, e1RM, volume, PRs, body-weight stats
    workout/             building and finishing workout sessions
    export/              JSON/CSV export and import
  types/                 TypeScript interfaces
  data/workoutProgram.ts default program and settings
  utils/                 dates, units, formatting
```
