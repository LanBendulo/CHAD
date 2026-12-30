# CHAD plan

Approved 30 December 2026. The user's change requests are marked (user).

## Decisions

- Phone: iPhone. No vibration in iPhone browsers, so feedback is visual.
- Static export, no server code. All data in IndexedDB on the phone.
- Days and weeks use Asia/Manila. Weeks start on Monday.
- (user) A workout belongs to the day it started, even if it passes midnight.
- Today's workout is the next routine in list order, not a fixed weekday.
- Rest timer uses timestamps. "Keep screen awake" is on by default during workouts. A locked phone cannot be alerted.

### Complete days (user)

A day counts toward adaptive targets only if "Done for today" was tapped, or breakfast, lunch and dinner are all logged. The user can change this for any day. A half-logged day must never count as low intake.

### Calorie targets

- Mifflin-St Jeor times an activity multiplier.
- Lose: 15% below maintenance, at most 500 kcal. Gain: 10% above, at most 300 kcal.
- Protein 1.8 g per kg, fat 25% of calories, carbs the rest.
- (user) Floor for both starting and adaptive targets: the higher of estimated resting burn, or 1,500 kcal (male) / 1,200 kcal (female). Manual targets may go anywhere.
- Adaptive: needs 21 days with at least 5 complete days and 3 weigh-ins in each week. Changes are at most 150 kcal a week and apply only if accepted. Never suggest less food while losing over 0.75% of body weight a week.

### Offline and updates (user)

- The service worker must control the whole site: serve it from the root, or set the needed header in vercel.json.
- No `skipWaiting: true`. A new version waits until no workout is active.
- Next.js 16.5 names some prefetch files wrongly in static builds made on Windows (vercel/next.js#85374). Vercel builds on Linux, so check offline use on the deployed app, not only on a local build.
- Phase 2 must prove that the deployed app opens and works in airplane mode.

### Address (user)

Real data lives only on the main Vercel production address, never on preview links. Phase 2 must state clearly which address to install.

The main address is https://chad-tracker-five.vercel.app (Vercel project `chad-tracker`). `chad-tracker.vercel.app` belongs to someone else. Pushing to `main` on GitHub updates the main address. It holds my real data from Phase 2 on.

### Exercises

- Drawings in `@bryllim/workout-guide` 1.0.0 are white PNGs, about 34 KB each. Tint with a CSS mask, load on demand, cache only those in routines.
- Ship a slim exercise list (about 30 KB), not the package's 540 KB module.
- Muscles: Chest, Back (Back, Lats, Upper Back), Lower back, Shoulders (Shoulders, Rear Delts), Biceps, Triceps, Forearms (Forearms, Grip), Core, Glutes, Quads, Hamstrings, Calves, Adductors.
- (user) "Posterior Chain" deadlifts: Glutes main; Hamstrings and Lower back secondary; keep Quads where listed.
- (user) Cardio holds the 14 "Legs" exercises plus rowing, swimming and SkiErg. Cardio and stretches never count toward weekly sets.
- (user) Show the full mapping for review in Phase 4.
- After mapping, a muscle counts once per exercise: main beats secondary.

### Ready for a later login and sync (user)

Login and sync may come later. Neither is built now, but the data is prepared:

- Every record has a random UUID, never an auto-incrementing number. Records kept once per day or week (days, weights, suggestions) use their date as the key.
- Every record has `createdAt` and `updatedAt`.
- Deleting a record removes it and adds a small row to `deletions` (table, record ID, time). Deleted items appear in no screen or total. Undoing a delete, or saving the same key again, removes that row.
- Backups include IDs, times and deletion records, and restore keeps them unchanged.
- All reads and writes go through `src/data`. Screens never touch the database.

## Tables

| Table | One record per | Holds |
|---|---|---|
| settings | app | Profile, theme, rest time, bar and plates, toggles, weekly goal, last backup |
| targets | change | Start day, calories, macros, source |
| foods | food | Name, serving, nutrition, favorite, last used |
| entries | logged item | Day, meal, quantity, copy of the nutrition values |
| days | date | The user's own complete or incomplete choice |
| weights | date | kg |
| exercises | custom exercise | Name, type, equipment, muscles |
| routines | routine | Order, exercises, sets, rep range, rest, supersets |
| workouts | workout | Status, start day, times, notes, rest timer, exercises and sets |
| suggestions | week | Estimated expenditure, proposed change, reason, answer |
| deletions | deleted record | `table:recordId` as ID, table, record ID, time deleted |

Workouts save as one record after every change. Records and volume are calculated, never stored.

## Phases

1. Tokens, Tuko, and Today, Food sheet, Live workout and Rest with sample data
2. Storage, first launch, targets, backup and restore, offline, install, first deployment. Done. Made-up data now lives only in `scripts/fixture.mjs`.
3. Foods, logging, re-logging, copy meal, daily and weekly views, weight log
4. Exercise library, routines, live workout, set types, supersets, rest timer, recovery
5. Calculators, next-set suggestions, history, calendar, records, charts, weekly sets
6. Adaptive targets, CSV export, credits, polish
