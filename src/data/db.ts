import { Dexie, type Table } from "dexie";
import type { Day, Deletion, Entry, Food, Routine, Settings, Stamped, Targets, Weight, Workout } from "./types";

type AnyRecord = Record<string, unknown>;

/** One step in the database's history. `change` rewrites old records, both on the phone and in old backups. */
export type Version = { stores: Record<string, string | null>; change?: Record<string, (record: AnyRecord) => AnyRecord> };

/**
 * Never edit a version that has been released. Add a new one below it, with a test.
 * Each entry lists only the tables that changed, and Dexie keeps everything else.
 */
export const VERSIONS: Version[] = [
  {
    stores: {
      settings: "id",
      targets: "id, day",
      foods: "id",
      entries: "id, day",
      days: "id",
      weights: "id",
      exercises: "id",
      routines: "id, order",
      workouts: "id, day, status, startedAt",
      suggestions: "id",
      deletions: "id",
    },
  },
];

export class ChadDb extends Dexie {
  declare settings: Table<Settings, string>;
  declare targets: Table<Targets, string>;
  declare foods: Table<Food, string>;
  declare entries: Table<Entry, string>;
  declare days: Table<Day, string>;
  declare weights: Table<Weight, string>;
  declare exercises: Table<Stamped & { name: string }, string>;
  declare routines: Table<Routine, string>;
  declare workouts: Table<Workout, string>;
  declare suggestions: Table<Stamped, string>;
  declare deletions: Table<Deletion, string>;

  /** The service worker also opens this database by name. See src/sw.js. */
  constructor(name = "chad", versions = VERSIONS) {
    super(name);
    versions.forEach(({ stores, change }, i) => {
      const version = this.version(i + 1).stores(stores);
      if (!change) return;
      version.upgrade(async (tx) => {
        for (const [table, rewrite] of Object.entries(change)) {
          await tx.table(table).toCollection().modify((record, ref) => { ref.value = rewrite(record); });
        }
      });
    });
  }
}

const deletionId = (table: string, recordId: string) => `${table}:${recordId}`;

/** Saves a record. If it was deleted before, it no longer counts as deleted. */
export async function save<T extends { id: string }>(db: ChadDb, table: Table<T, string>, record: NoInfer<T>): Promise<void> {
  await db.transaction("rw", table, db.deletions, async () => {
    await table.put(record);
    await db.deletions.delete(deletionId(table.name, record.id));
  });
}

/** Deletes a record and leaves a small note, so a future sync knows. */
export async function remove<T>(db: ChadDb, table: Table<T, string>, recordId: string, now: number): Promise<void> {
  await db.transaction("rw", table, db.deletions, async () => {
    if (!(await table.get(recordId))) return;
    await table.delete(recordId);
    await db.deletions.put({ id: deletionId(table.name, recordId), table: table.name, recordId, deletedAt: now });
  });
}
