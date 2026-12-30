import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as actions from "./actions";
import { backupDue, createBackup, readBackup, restoreBackup } from "./backup";
import { ChadDb, remove, save, VERSIONS, type Version } from "./db";
import { newStamp } from "./stamp";
import type { Food, Profile, Routine } from "./types";

const NOW = Date.parse("2026-12-30T12:00:00+08:00");
const DAY = "2026-12-30";
const profile: Profile = { sex: "male", age: 25, ageDay: DAY, heightCm: 175, activity: "moderate", goal: "lose" };
const goal = { kcal: 2270, protein: 135, carbs: 291, fat: 63 };
const rice: Food = { ...newStamp(NOW), name: "Rice", serving: "1 cup", nutrition: { kcal: 205, protein: 4, carbs: 45, fat: 0 }, favorite: false };
const routine: Routine = {
  ...newStamp(NOW), name: "Push day", order: 0,
  exercises: [{ exerciseId: "bench-press", name: "Bench Press", repMin: 8, repMax: 10, restSec: 120, sets: [{}, {}], last: [] }],
};

let count = 0;
let db: ChadDb;
const reopen = () => { db.close(); db = new ChadDb(db.name); };
const today = () => actions.readToday(db, DAY);

beforeEach(() => { db = new ChadDb(`test-${count++}`); });
afterEach(() => db.delete());

async function fill() {
  await actions.finishSetup(db, profile, 75, goal, "estimate", NOW);
  await db.foods.add(rice);
  await db.routines.add(routine);
  await actions.logFood(db, rice, "lunch", 1.5, NOW);
  await actions.toggleDayDone(db, NOW);
  await actions.beginWorkout(db, NOW);
  await actions.recordSet(db, { exercise: 0, set: 0 }, { kg: 60, reps: 9 }, NOW);
  await db.foods.add({ ...rice, id: "old-food" });
  await remove(db, db.foods, "old-food", NOW);
}

describe("saving", () => {
  it("keeps setup, food and the day's mark after closing the app", async () => {
    await fill();
    reopen();
    const data = await today();
    expect(data.settings?.profile).toEqual(profile);
    expect(data.targets).toMatchObject({ ...goal, day: DAY, source: "estimate" });
    expect(data.weight).toMatchObject({ id: DAY, kg: 75 });
    expect(data.entries).toMatchObject([{ name: "Rice", quantity: 1.5, meal: "lunch" }]);
    expect(data.mark).toBe("complete");
  });

  it("keeps the target each past day had", async () => {
    const later = NOW + 86_400_000;
    await actions.saveTargets(db, goal, "estimate", NOW);
    await actions.saveTargets(db, { ...goal, kcal: 2000 }, "manual", later);
    await actions.saveTargets(db, { ...goal, kcal: 2100 }, "manual", later + 1);
    expect((await actions.readToday(db, DAY)).targets?.kcal).toBe(2270);
    expect((await actions.readToday(db, "2027-01-15")).targets?.kcal).toBe(2100);
  });

  it("undoing a logged food removes it and leaves a deletion record", async () => {
    await db.foods.add(rice);
    const undo = await actions.logFood(db, rice, "lunch", 2, NOW);
    const [entry] = await db.entries.toArray();
    await undo(NOW + 1000);
    expect((await today()).entries).toEqual([]);
    expect(await db.foods.get(rice.id)).not.toHaveProperty("lastUsedAt", NOW);
    expect(await db.deletions.toArray()).toEqual([{ id: `entries:${entry!.id}`, table: "entries", recordId: entry!.id, deletedAt: NOW + 1000 }]);
  });

  it("clears the deletion record when a deleted date is saved again", async () => {
    await actions.saveWeight(db, 75, NOW);
    await remove(db, db.weights, DAY, NOW);
    expect(await db.deletions.count()).toBe(1);
    await actions.saveWeight(db, 74.5, NOW);
    expect(await db.deletions.count()).toBe(0);
    await remove(db, db.weights, "2020-01-01", NOW);
    expect(await db.deletions.count()).toBe(0);
  });

  it("keeps the created time and moves the updated time", async () => {
    await actions.saveWeight(db, 75, NOW);
    await actions.saveWeight(db, 76, NOW + 5000);
    expect(await db.weights.toArray()).toEqual([{ id: DAY, kg: 76, createdAt: NOW, updatedAt: NOW + 5000 }]);
  });
});

describe("workout recovery", () => {
  beforeEach(async () => {
    await db.routines.add(routine);
    await actions.beginWorkout(db, NOW);
  });

  it("comes back after a crash, with sets and rest intact", async () => {
    await actions.recordSet(db, { exercise: 0, set: 0 }, { kg: 60, reps: 9 }, NOW + 1000);
    reopen();
    const { workout } = await today();
    expect(workout).toMatchObject({ status: "active", rest: { startedAt: NOW + 1000, endsAt: NOW + 121_000 } });
    expect(workout?.exercises[0]?.sets).toEqual([{ done: { kg: 60, reps: 9 } }, {}]);
  });

  it("is still there after midnight, on the day it started", async () => {
    const { workout } = await actions.readToday(db, "2026-12-31");
    expect(workout).toMatchObject({ status: "active", day: DAY });
  });

  it("ignores a double tap", async () => {
    const at = { exercise: 0, set: 0 };
    await Promise.all([actions.recordSet(db, at, { kg: 60, reps: 9 }, NOW), actions.recordSet(db, at, { kg: 60, reps: 9 }, NOW)]);
    expect((await today()).workout?.exercises[0]?.sets).toEqual([{ done: { kg: 60, reps: 9 } }, {}]);
    await actions.beginWorkout(db, NOW + 1);
    expect(await db.workouts.count()).toBe(1);
  });

  it("undoes a set and a finish", async () => {
    const undoSet = await actions.recordSet(db, { exercise: 0, set: 0 }, { kg: 60, reps: 9 }, NOW);
    await undoSet!(NOW + 1);
    expect((await today()).workout?.exercises[0]?.sets).toEqual([{}, {}]);
    const undoFinish = await actions.endWorkout(db, NOW + 2);
    expect((await today()).workout?.status).toBe("done");
    await undoFinish!(NOW + 3);
    expect((await today()).workout?.status).toBe("active");
  });
});

describe("migrations", () => {
  /** A pretend next version: renames a field and adds a table. */
  const next: Version[] = [
    ...VERSIONS,
    { stores: { notes: "id" }, change: { weights: ({ kg, ...rest }) => ({ ...rest, grams: (kg as number) * 1000 }) } },
  ];

  it("rewrites old records and keeps everything else", async () => {
    await fill();
    const before = JSON.parse(await createBackup(db, NOW)).tables;
    db.close();
    const updated = new ChadDb(db.name, next);
    const after = JSON.parse(await createBackup(updated, NOW)).tables;
    updated.close();
    expect(after.weights).toEqual([{ id: DAY, createdAt: NOW, updatedAt: NOW, grams: 75_000 }]);
    expect(after.notes).toEqual([]);
    for (const table of Object.keys(before)) if (table !== "weights") expect(after[table]).toEqual(before[table]);
  });

  it("brings an old backup up to date the same way", async () => {
    await fill();
    const result = readBackup(await createBackup(db, NOW), next);
    // The checks below describe the current version, where a weight needs `kg`.
    expect(result.ok).toBe(false);
    const harmless: Version[] = [...VERSIONS, { stores: {}, change: { foods: (f) => ({ ...f, tag: "new" }) } }];
    const good = readBackup(await createBackup(db, NOW), harmless);
    expect(good.ok && good.backup.tables.foods).toMatchObject([{ name: "Rice", tag: "new" }]);
    expect(good.ok && good.backup.version).toBe(2);
  });
});

describe("backup and restore", () => {
  it("brings back everything exactly, including times and deletion records", async () => {
    await fill();
    const content = await createBackup(db, NOW + 50);
    const before = JSON.parse(content).tables;
    const result = readBackup(content);
    if (!result.ok) throw new Error(result.problem);
    expect(result.summary).toEqual({ exportedAt: NOW + 50, foodDays: 1, foods: 1, weights: 1, routines: 1, workouts: 1 });

    const other = new ChadDb(`${db.name}-new-phone`);
    await other.foods.add({ ...rice, id: "replaced" });
    await restoreBackup(other, result.backup);
    const after = JSON.parse(await createBackup(other, NOW)).tables;
    expect(before.deletions).toHaveLength(1);
    expect(after).toEqual({ ...before, settings: [{ ...before.settings[0], lastBackupAt: NOW + 50 }] });
    await other.delete();
  });

  it("refuses files that aren't usable, with a reason", async () => {
    await fill();
    const good = JSON.parse(await createBackup(db, NOW));
    const problem = (change: (b: typeof good) => void) => {
      const copy = structuredClone(good);
      change(copy);
      const result = readBackup(JSON.stringify(copy));
      return result.ok ? "accepted" : result.problem;
    };
    expect(readBackup("not json")).toMatchObject({ ok: false });
    expect(readBackup("null")).toMatchObject({ ok: false });
    expect(readBackup("[]")).toMatchObject({ ok: false });
    expect(problem((b) => { b.app = "Other"; })).toMatch(/isn't a CHAD backup/);
    expect(problem((b) => { b.version = 99; })).toMatch(/newer version/);
    expect(problem((b) => { b.version = 0; })).toMatch(/isn't a CHAD backup/);
    expect(problem((b) => { b.tables.entries[0].quantity = "lots"; })).toMatch(/damaged \(entries\)/);
    expect(problem((b) => { b.tables.workouts[0].exercises[0].sets[0].done.kg = null; })).toMatch(/damaged \(workouts\)/);
    expect(problem((b) => { b.tables.foods.push(b.tables.foods[0]); })).toMatch(/damaged \(foods\)/);
    expect(problem((b) => { b.tables.foods = [null]; })).toMatch(/damaged \(foods\)/);
    expect(problem((b) => { b.tables.weights[0].id = "2026-99-99"; })).toMatch(/damaged \(weights\)/);
    expect(problem((b) => { b.tables.settings = []; })).toMatch(/no settings/);
    expect(problem((b) => { b.tables.mystery = []; })).toMatch(/damaged/);
    expect(problem(() => {})).toBe("accepted");
  });

  it("keeps the current data if a restore fails partway", async () => {
    await fill();
    const before = await createBackup(db, NOW);
    const bad = JSON.parse(before);
    bad.tables.workouts = [{ noId: true }];
    await expect(restoreBackup(db, bad)).rejects.toThrow();
    expect(await createBackup(db, NOW)).toBe(before);
  });

  it("reminds after 7 days, counted from the start if there was never a backup", () => {
    const days = (n: number) => n * 86_400_000;
    expect(backupDue(undefined, 0, days(6.9))).toBe(false);
    expect(backupDue(undefined, 0, days(7))).toBe(true);
    expect(backupDue(days(5), 0, days(8))).toBe(false);
    expect(backupDue(days(5), 0, days(12))).toBe(true);
  });

  it("saves a food again without losing it to an old deletion", async () => {
    await db.foods.add(rice);
    await remove(db, db.foods, rice.id, NOW);
    await save(db, db.foods, rice);
    expect([await db.foods.count(), await db.deletions.count()]).toEqual([1, 0]);
  });
});
