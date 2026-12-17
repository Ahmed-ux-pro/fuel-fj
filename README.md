# Fuel

A small, installable web app that works out how much you should eat and drink today, then lets you tick it off.

Enter your body, activity level and goal once. Fuel calculates your resting energy, daily burn, calorie target, protein / carbs / fat split, fiber and water target. Then it gives you a simple daily screen: a calorie ring, macro bars, a water glass you can tap, a meal plan, and a 30-day history.

Everything is stored on your device. There is no account, no server and no analytics on your food data.

## Features

- **Personal targets** — Mifflin-St Jeor BMR, activity multiplier, goal adjustment, protein per kg, 28% fat, carbs from the remainder, 14 g fiber per 1,000 kcal.
- **Water target** — 35 ml per kg, plus exercise and heat/humidity adjustments.
- **Today** — calorie ring, macro progress, tappable water glass, meal checklist.
- **Meals** — suggested plan with per-meal macros and ideas, plus your own meals with an optional photo.
- **History** — 30-day calendar with calorie and water rings per day.
- **Reminders** — meal, water and monthly check-in notifications while the app is open.
- **Units** — metric and imperial.
- **Installable** — web app manifest, icons and a service worker for notifications.

## Getting started

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
pnpm typecheck   # tsc --noEmit
pnpm build       # production build
pnpm start       # serve the production build
```

## How the numbers are calculated

| Step | Formula |
| --- | --- |
| BMR | `10 × kg + 6.25 × cm − 5 × age + (male ? +5 : −161)` (Mifflin-St Jeor) |
| Maintenance | `BMR × activity multiplier` (1.2 – 1.9) |
| Target | `maintenance + goal delta` (−500 lose, 0 maintain, +300 gain), floored at 1,500 kcal (men) / 1,200 kcal (women) |
| Protein | `kg × (1.2 – 2.0 g/kg by activity + 0.2 g/kg when losing)` |
| Fat | `28% of target calories ÷ 9` |
| Carbs | `(target − protein kcal − fat kcal) ÷ 4` |
| Fiber | `target ÷ 1,000 × 14` |
| Water | `kg × 35 ml + (minutes ÷ 30 × 350 ml) + climate extra + 250 ml if humid` |

The **How** tab shows the same formulas with your own numbers substituted in.

These are estimates, not medical advice. Real needs vary by roughly ±10%; track weight for 2–3 weeks and adjust.

## Project structure

```
app/
  layout.tsx            fonts, metadata, viewport
  page.tsx              renders <FuelApp />
  globals.css           Tailwind v4 theme tokens
  manifest.ts           PWA manifest
  opengraph-image.tsx   generated social card
  robots.ts, sitemap.ts
components/
  app/                  screens and app shell
  fitness/              form controls and weather lookup
  ui/                   shadcn primitives
lib/
  nutrition.ts          formulas, meal templates, types
  storage.ts            localStorage schema and day helpers
  reminders.ts          notification scheduling
  site.ts               canonical site URL
public/
  meals/                meal photos
  sw.js                 notification service worker
```

## Data and privacy

All data lives in `localStorage` under the `fuel:` prefix:

- `fuel:profile` — body, activity, goal, units
- `fuel:days` — up to 120 days of meals, water and targets
- `fuel:reminders` — notification settings
- `fuel:measured-at` — last measurement date
- `fuel:fired` — reminders already shown today

Meal photos are compressed to a 480 px JPEG data URL and stored in the same place. Clearing site data deletes everything. There is no sync between devices.

## Known limitations

- **Reminders only fire while the app is open.** There is no push server, so a closed tab cannot notify you.
- **Photos share the ~5 MB localStorage budget.** A few dozen photos will fill it; the app warns you when writes fail.
- **No export or backup.** Clearing browser data loses your history.
- **Light theme only.**
- **No tests or CI.**

## Roadmap

1. Export / import a JSON backup, and move photos to IndexedDB.
2. Real web push (Vercel Cron + `web-push`) so reminders work with the app closed.
3. Optional account + Postgres sync (Neon + Drizzle) with local-first fallback.
4. Dark theme and a proper 192/512 maskable icon set.
5. Offline caching in the service worker (or Serwist) so the app opens without a network.
6. Unit and component tests for the nutrition math and storage helpers.
