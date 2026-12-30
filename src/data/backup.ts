import { VERSIONS, type ChadDb, type Version } from "./db";

type AnyRecord = Record<string, unknown>;
export type Backup = { app: "CHAD"; version: number; exportedAt: number; tables: Record<string, AnyRecord[]> };
export type BackupSummary = { exportedAt: number; foodDays: number; foods: number; weights: number; routines: number; workouts: number };

const WEEK = 7 * 24 * 60 * 60 * 1000;

export async function createBackup(db: ChadDb, now: number): Promise<string> {
  const tables: Backup["tables"] = {};
  await db.transaction("r", db.tables, async () => {
    for (const table of db.tables) tables[table.name] = await table.toArray();
  });
  return JSON.stringify({ app: "CHAD", version: Math.round(db.verno), exportedAt: now, tables } satisfies Backup);
}

export function backupDue(lastBackupAt: number | undefined, startedAt: number, now: number): boolean {
  return now - (lastBackupAt ?? startedAt) >= WEEK;
}

// What each record needs for the app to work. Extra fields are kept as they are.
const text = (v: unknown) => typeof v === "string" && v !== "";
const number = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0;
const date = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const oneOf = (...list: string[]) => (v: unknown) => list.includes(v as string);
const flag = (v: unknown) => typeof v === "boolean";
const optional = (check: Check) => (v: unknown) => v === undefined || check(v);
const list = (check: Check) => (v: unknown) => Array.isArray(v) && v.every(check);
const shape = (fields: Record<string, Check>) => (v: unknown) =>
  typeof v === "object" && v !== null && !Array.isArray(v) && Object.entries(fields).every(([key, check]) => check((v as AnyRecord)[key]));
type Check = (value: unknown) => boolean;

const stamps = { id: text, createdAt: number, updatedAt: number };
const nutrition = { kcal: number, protein: number, carbs: number, fat: number };
const setValues = shape({ kg: number, reps: number });
const exercise = shape({
  exerciseId: text, name: text, repMin: number, repMax: number, restSec: number, sets: list(shape({ done: optional(setValues) })), last: list(setValues),
});

const RECORDS: Record<string, Check> = {
  settings: shape({
    ...stamps,
    id: oneOf("app"),
    theme: oneOf("dark", "light", "system"),
    mascot: flag,
    lastBackupAt: optional(number),
    profile: optional(shape({
      sex: oneOf("female", "male"), age: number, ageDay: date, heightCm: number,
      activity: oneOf("sedentary", "light", "moderate", "active", "very"), goal: oneOf("lose", "maintain", "gain"),
    })),
  }),
  targets: shape({ ...stamps, ...nutrition, day: date, source: oneOf("estimate", "manual", "adaptive") }),
  foods: shape({ ...stamps, name: text, serving: text, nutrition: shape(nutrition), favorite: flag, lastUsedAt: optional(number), lastQuantity: optional(number) }),
  entries: shape({ ...stamps, day: date, meal: oneOf("breakfast", "lunch", "dinner", "snacks"), name: text, quantity: number, nutrition: shape(nutrition) }),
  days: shape({ ...stamps, id: date, mark: oneOf("complete", "incomplete") }),
  weights: shape({ ...stamps, id: date, kg: number }),
  exercises: shape({ ...stamps, name: text }),
  routines: shape({ ...stamps, name: text, order: number, exercises: list(exercise) }),
  workouts: shape({
    ...stamps, name: text, status: oneOf("active", "done"), day: date, startedAt: number, endedAt: optional(number),
    rest: optional(shape({ startedAt: number, endsAt: number })), exercises: list(exercise),
  }),
  suggestions: shape(stamps),
  deletions: shape({ id: text, table: text, recordId: text, deletedAt: number }),
};

export type ReadResult = { ok: true; backup: Backup; summary: BackupSummary } | { ok: false; problem: string };

/** Checks a file and brings an older backup up to date. It changes nothing on the phone. */
export function readBackup(content: string, versions: Version[] = VERSIONS): ReadResult {
  const fail = (problem: string): ReadResult => ({ ok: false, problem });
  let file: unknown;
  try {
    file = JSON.parse(content);
  } catch {
    return fail("This file can't be read. It may be damaged, or not a CHAD backup.");
  }
  if (!shape({ app: oneOf("CHAD"), version: number, exportedAt: number, tables: shape({}) })(file)) return fail("This isn't a CHAD backup.");
  const { version, exportedAt, tables: saved } = file as Backup;
  if (version > versions.length) return fail("This backup was made by a newer version of CHAD. Update the app, then try again.");
  if (version < 1 || !Number.isInteger(version)) return fail("This isn't a CHAD backup.");

  const tables = { ...saved };
  if (!Object.values(tables).every(Array.isArray)) return fail("This backup is damaged. Nothing was changed.");
  try {
    for (const { change = {} } of versions.slice(version))
      for (const [table, rewrite] of Object.entries(change)) if (tables[table]) tables[table] = tables[table].map(rewrite);
  } catch {
    return fail("This backup is damaged. Nothing was changed.");
  }

  const known = new Set<string>();
  for (const { stores } of versions) for (const [name, keys] of Object.entries(stores)) if (keys === null) known.delete(name); else known.add(name);
  for (const [name, records] of Object.entries(tables)) {
    const check = RECORDS[name];
    if (!known.has(name) || (check && !records.every(check)) || new Set(records.map((r) => r?.id)).size !== records.length) {
      return fail(`This backup is damaged (${name}). Nothing was changed.`);
    }
  }
  const count = (name: string) => tables[name]?.length ?? 0;
  if (count("settings") === 0) return fail("This backup has no settings in it, so it can't be used.");
  return {
    ok: true,
    backup: { app: "CHAD", version: versions.length, exportedAt, tables },
    summary: {
      exportedAt,
      foodDays: new Set(tables.entries?.map((e) => e.day)).size,
      foods: count("foods"),
      weights: count("weights"),
      routines: count("routines"),
      workouts: count("workouts"),
    },
  };
}

/** Replaces everything in one step. If any part fails, the phone keeps what it had. */
export async function restoreBackup(db: ChadDb, backup: Backup): Promise<void> {
  await db.transaction("rw", db.tables, async () => {
    for (const table of db.tables) {
      await table.clear();
      await table.bulkAdd(backup.tables[table.name] ?? []);
    }
    // This file is itself a backup of what is now on the phone.
    await db.settings.update("app", { lastBackupAt: backup.exportedAt });
  });
}
