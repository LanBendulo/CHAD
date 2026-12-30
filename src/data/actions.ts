import { manilaDay } from "@/logic/day";
import { isDayComplete } from "@/logic/food";
import { adjustRest } from "@/logic/rest";
import { addSet, finishWorkout, logSet, nextRoutine, position, skipExercise, startWorkout, type Position } from "@/logic/workout";
import { remove, save, type ChadDb } from "./db";
import { newStamp } from "./stamp";
import type { Entry, Food, Meal, Nutrition, Profile, Settings, SetValues, Targets, Workout } from "./types";

/** Everything the screens show for one day, read together so it always matches. */
export async function readToday(db: ChadDb, day: string) {
  return db.transaction("r", [db.settings, db.targets, db.foods, db.entries, db.days, db.weights, db.routines, db.workouts], async () => {
    const [settings, targets, foods, entries, mark, weight, routines, active, today, last] = await Promise.all([
      db.settings.get("app"),
      db.targets.where("day").belowOrEqual(day).toArray(),
      db.foods.toArray(),
      db.entries.where("day").equals(day).toArray(),
      db.days.get(day),
      db.weights.orderBy("id").last(),
      db.routines.orderBy("order").toArray(),
      db.workouts.where("status").equals("active").last(),
      db.workouts.where("day").equals(day).sortBy("startedAt"),
      db.workouts.orderBy("startedAt").last(),
    ]);
    return {
      settings,
      targets: targets.sort((a, b) => a.day.localeCompare(b.day) || a.createdAt - b.createdAt).at(-1),
      foods,
      entries: entries.sort((a, b) => a.createdAt - b.createdAt),
      mark: mark?.mark,
      weight,
      routine: nextRoutine(routines, last?.routineId),
      workout: active ?? today.at(-1),
    };
  });
}

export type Today = Awaited<ReturnType<typeof readToday>>;

const blankSettings = (now: number): Settings => ({ id: "app", createdAt: now, updatedAt: now, theme: "dark", mascot: true });

export async function changeSettings(db: ChadDb, changes: Partial<Omit<Settings, "id" | "createdAt" | "updatedAt">>, now: number): Promise<void> {
  await db.transaction("rw", db.settings, async () => {
    const before = (await db.settings.get("app")) ?? blankSettings(now);
    await db.settings.put({ ...before, ...changes, updatedAt: now });
  });
}

/** One weight per day. Saving again the same day replaces it. */
export async function saveWeight(db: ChadDb, kg: number, now: number): Promise<void> {
  const id = manilaDay(now);
  await db.transaction("rw", db.weights, db.deletions, async () => {
    const before = await db.weights.get(id);
    await save(db, db.weights, { id, createdAt: before?.createdAt ?? now, updatedAt: now, kg });
  });
}

export async function saveTargets(db: ChadDb, { kcal, protein, carbs, fat }: Nutrition, source: Targets["source"], now: number): Promise<void> {
  await save(db, db.targets, { ...newStamp(now), day: manilaDay(now), kcal, protein, carbs, fat, source });
}

export async function saveProfile(db: ChadDb, profile: Profile, kg: number, now: number): Promise<void> {
  await db.transaction("rw", db.settings, db.weights, db.deletions, async () => {
    await changeSettings(db, { profile }, now);
    const latest = await db.weights.orderBy("id").last();
    if (latest?.kg !== kg) await saveWeight(db, kg, now);
  });
}

/** First launch: all or nothing, so a crash can't leave half a setup. */
export async function finishSetup(db: ChadDb, profile: Profile, kg: number, targets: Nutrition, source: Targets["source"], now: number): Promise<void> {
  await db.transaction("rw", db.settings, db.weights, db.targets, db.deletions, async () => {
    await saveProfile(db, profile, kg, now);
    await saveTargets(db, targets, source, now);
  });
}

/** Returns a function that undoes it. */
export async function logFood(db: ChadDb, food: Food, meal: Meal, quantity: number, now: number) {
  const entry: Entry = {
    ...newStamp(now), day: manilaDay(now), meal, foodId: food.id, name: food.name, serving: food.serving, quantity, nutrition: food.nutrition,
  };
  await db.transaction("rw", db.entries, db.foods, db.deletions, async () => {
    await save(db, db.entries, entry);
    await db.foods.update(food.id, { lastUsedAt: now, lastQuantity: quantity, updatedAt: now });
  });
  return (later: number) =>
    db.transaction("rw", db.entries, db.foods, db.deletions, async () => {
      await remove(db, db.entries, entry.id, later);
      await db.foods.update(food.id, { lastUsedAt: food.lastUsedAt, lastQuantity: food.lastQuantity, updatedAt: later });
    });
}

export async function toggleDayDone(db: ChadDb, now: number): Promise<void> {
  const id = manilaDay(now);
  await db.transaction("rw", db.days, db.entries, db.deletions, async () => {
    const before = await db.days.get(id);
    const entries = await db.entries.where("day").equals(id).toArray();
    const mark = isDayComplete(entries, before?.mark) ? "incomplete" : "complete";
    await save(db, db.days, { id, createdAt: before?.createdAt ?? now, updatedAt: now, mark });
  });
}

/** Starts the next routine, unless a workout is already going. */
export async function beginWorkout(db: ChadDb, now: number): Promise<void> {
  await db.transaction("rw", db.workouts, db.routines, async () => {
    if (await db.workouts.where("status").equals("active").count()) return;
    const last = await db.workouts.orderBy("startedAt").last();
    const routine = nextRoutine(await db.routines.orderBy("order").toArray(), last?.routineId);
    if (routine) await db.workouts.add(startWorkout(routine, manilaDay(now), newStamp(now)));
  });
}

/** Changes the workout in progress as one step. Returns a function that undoes it, or nothing if nothing changed. */
async function changeWorkout(db: ChadDb, now: number, change: (workout: Workout) => Workout) {
  const before = await db.transaction("rw", db.workouts, async () => {
    const current = await db.workouts.where("status").equals("active").last();
    if (!current) return;
    const next = change(current);
    if (next === current) return;
    await db.workouts.put({ ...next, updatedAt: now });
    return current;
  });
  return before && (async (later: number) => { await db.workouts.put({ ...before, updatedAt: later }); });
}

/** `at` is the set on screen. A second tap that arrives late no longer matches, so it can't log twice. */
export const recordSet = (db: ChadDb, at: Position, values: SetValues, now: number) =>
  changeWorkout(db, now, (workout) => {
    const next = position(workout);
    return next?.exercise === at.exercise && next.set === at.set ? logSet(workout, values, now) : workout;
  });

export const addWorkoutSet = (db: ChadDb, now: number) =>
  changeWorkout(db, now, (workout) => addSet(workout, position(workout)?.exercise ?? workout.exercises.length - 1));

export const skipWorkoutExercise = (db: ChadDb, now: number) =>
  changeWorkout(db, now, (workout) => {
    const at = position(workout);
    return at ? skipExercise(workout, at.exercise) : workout;
  });

export const moveRest = (db: ChadDb, seconds: number, now: number) =>
  changeWorkout(db, now, (workout) => (workout.rest ? { ...workout, rest: adjustRest(workout.rest, seconds, now) } : workout));

export const endRest = (db: ChadDb, now: number) =>
  changeWorkout(db, now, (workout) => (workout.rest ? { ...workout, rest: undefined } : workout));

export const endWorkout = (db: ChadDb, now: number) => changeWorkout(db, now, (workout) => finishWorkout(workout, now));
