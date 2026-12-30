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

## Commands

`npm run check` runs type check, lint, tests and the production build. `npm run phone` serves the production build on the home Wi-Fi.

## Publishing

- Repository: https://github.com/LanBendulo/CHAD (public, so never commit personal data). Pushing to `main` updates https://chad-tracker-five.vercel.app by itself.
- The user wants to see finished changes on their phone without extra steps: after a change they asked for passes `npm run check`, `npm run interactions` and `npm run screenshots`, commit it and push to `main`.
- From Phase 2 on, that address holds the user's real data. Never push a schema change without a tested migration.
