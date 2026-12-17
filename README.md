# Fuel

A small, installable web app that works out how much you should eat and drink today, then lets you tick it off.

Enter your body, activity level and goal once. Fuel calculates your resting energy, daily burn, calorie target, protein / carbs / fat split, fiber and water target. Then it gives you a simple daily screen: a calorie ring, macro bars, a water glass you can tap, a meal plan, and a 30-day history.

Your food data stays on your device. There is no account and no analytics; the only server-side data is the push subscription and reminder schedule needed to notify you when the app is closed.

## Features

- **Personal targets** — Mifflin-St Jeor BMR, activity multiplier, goal adjustment, protein per kg, 28% fat, carbs from the remainder, 14 g fiber per 1,000 kcal.
- **Water target** — 35 ml per kg, plus exercise and heat/humidity adjustments.
- **Today** — calorie ring, macro progress, tappable water glass, meal checklist.
- **Meals** — suggested plan with per-meal macros and ideas, plus your own meals with an optional photo.
- **History** — 30-day calendar with calorie and water rings per day.
- **Reminders** — meal, water and monthly check-in notifications, in-app and as background web push when the app is closed.
- **Units** — metric and imperial.
- **Installable** — web app manifest, icons and a service worker for notifications.
- **Adaptive theme** — follows the device light or dark appearance.
- **Offline** — the service worker caches the app shell and assets, so Fuel opens and works without a network after the first visit. Everything you log is written to `localStorage` and reminders keep firing while the app is open.

## Getting started

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Background push needs `DATABASE_URL` (Neon Postgres); everything else runs without it.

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
  api/push/             public key, subscribe and cron route handlers
components/
  app/                  screens and app shell
  fitness/              form controls and weather lookup
  ui/                   shadcn primitives
lib/
  nutrition.ts          formulas, meal templates, types
  storage.ts            localStorage schema and day helpers
  reminders.ts          in-app notification scheduling
  push.ts               browser subscribe / sync / disable / test
  push-server.ts        VAPID keys and web-push delivery
  push-schedule.ts      timezone-aware due calculation and sanitizing
  push-deliver.ts       sends due reminders and records what was sent
  push-loop.ts          starts, wakes and repairs the per-subscription loop
  push-types.ts         shared push schedule types
  db/                   Drizzle client and schema (Neon Postgres)
  site.ts               canonical site URL
workflows/
  push-reminders.ts     durable sleep-until-due reminder loop
public/
  meals/                meal photos
  sw.js                 offline cache and notification service worker
```

## Data and privacy

All data lives in `localStorage` under the `fuel:` prefix:

- `fuel:profile` — body, activity, goal, units
- `fuel:days` — up to 120 days of meals, water and targets
- `fuel:reminders` — notification settings
- `fuel:measured-at` — last measurement date
- `fuel:fired` — reminders already shown today

Meal photos are compressed to a 480 px JPEG data URL and stored in the same place. Clearing site data deletes everything. There is no sync between devices.

Background push adds a small server-side footprint in Neon Postgres: the browser's push endpoint and keys, your IANA timezone, the reminder schedule, and a per-day record of what has already been sent. No food, weight or profile data leaves the device.

## Background push notifications

Reminders can arrive with the app closed through the standard Web Push protocol: the browser's `PushManager` subscribes, `web-push` on the server signs the payload with VAPID keys, and the browser vendor's push service delivers it. VAPID keys are generated on first use and stored in the `app_settings` table, so there is nothing to configure by hand.

Each subscription gets a durable reminder loop built on the [Workflow SDK](https://workflow-sdk.dev). The loop reads the schedule, sleeps until the next reminder is due, sends it, and repeats, so a meal at 13:00 arrives at 13:00 without polling and without an external scheduler. Loops run on the QuickJS runtime with snapshotting, which keeps resume cost flat however long they live. Saving a new schedule wakes the loop so it re-plans immediately, and a loop whose run has died is replaced on the next app open.

`GET /api/push/cron` is the safety net. It delivers anything already due and restarts a loop whose run has finished or failed. A `vercel.json` cron calls it once a day, and it is idempotent and self-throttled to one run per 50 seconds, so it is also safe to ping from an external scheduler if you want a tighter net. Set `CRON_SECRET` to require `Authorization: Bearer <CRON_SECRET>` (or `?secret=`).

The 15-minute grace window means an occasional late or skipped tick does not lose a reminder. Queued pushes are kept for an hour (TTL), so a device that is briefly offline still receives the reminder when it reconnects. Use **Send test** in the Reminders card to confirm delivery with the app closed.

## Known limitations

- **Background reminders need the Workflow runtime.** Loops run on Vercel's Workflow infrastructure; on a host without a World configured, only in-app reminders fire. On iOS, web push requires the app to be added to the Home Screen.
- **Photos share the ~5 MB localStorage budget.** A few dozen photos will fill it; the app warns you when writes fail.
- **No export or backup.** Clearing browser data loses your history.
- **No tests or CI.**

## Roadmap

1. Export / import a JSON backup, and move photos to IndexedDB.
2. Optional account + Postgres sync (Neon + Drizzle) with local-first fallback.
3. Dark theme and a proper 192/512 maskable icon set.
4. Unit and component tests for the nutrition math and storage helpers.
