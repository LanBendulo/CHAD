# CHAD

Personal macro and workout tracker. One user, one iPhone, installed as a PWA from Vercel. Always write the name in capitals.

- **Before any UI work, read DESIGN.md.** After UI work, run `npm run screenshots` and review the images against it.
- Read PLAN.md for the approved decisions, data tables, formulas and phases. Build one phase at a time and stop after each one until the user says "continue".
- Keep it simple: no accounts, server code, API keys, analytics or placeholder features. If two solutions work equally well for one user, take the simpler one.
- `reference/` is private. Never commit, build, deploy or delete it.

## Code

- `src/app` pages, `src/components` UI, `src/logic` pure calculations with tests beside them, `src/data` types and storage.
- Only `src/data` reads or writes data. Screens use its hook and never touch the database. Calculations never read the clock or storage; pass values in.
- Every record has a UUID (or its date), `createdAt` and `updatedAt`. Deleting leaves a row in `deletions`. See PLAN.md.
- Colors, type, spacing and motion come only from the tokens in `src/app/globals.css`. Tailwind's default palette and type scale are switched off.
- Next.js docs for the installed version are in `node_modules/next/dist/docs`. Check them before using an API.
- TypeScript stays on 6.0 until eslint-config-next supports newer versions.

## Offline and updates

- `src/sw.js` is the service worker, hand-written so it stays small. `scripts/build-sw.mjs` adds the file list after each build and writes it to the site root. Because of that step, `vercel.json` publishes `out` as plain files: the Next.js preset would leave the service worker out.
- A new version waits until no workout is active. Never call `skipWaiting` automatically.
- Database changes go in a new entry at the end of `VERSIONS` in `src/data/db.ts`. Never edit an old entry. The same steps update old backups, so also extend the checks in `src/data/backup.ts`, and leave `scripts/fixture.mjs` at version 1.

## Commands

`npm run check` runs type check, lint, tests and the production build. `npm run browser` then runs `interactions`, `screenshots` and `offline` together. `npm run offline -- https://address` tests a live site. `npm run phone` serves the production build on the home Wi-Fi.

## Publishing

- Repository: https://github.com/LanBendulo/CHAD (public, so never commit personal data). Pushing to `main` updates https://chad-tracker-five.vercel.app by itself.
- The user wants to see finished changes on their phone without extra steps: after a change they asked for passes `npm run check` and `npm run browser`, commit it and push to `main`.
- From Phase 2 on, that address holds the user's real data. Never push a schema change without a tested migration.
