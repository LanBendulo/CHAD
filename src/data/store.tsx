"use client";

import { liveQuery } from "dexie";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { manilaDay } from "@/logic/day";
import type { Position } from "@/logic/workout";
import * as actions from "./actions";
import { createBackup, readBackup, restoreBackup, type Backup } from "./backup";
import { ChadDb } from "./db";
import type { Food, Meal, Nutrition, Profile, SetValues, Settings, Targets } from "./types";

/** The only door to the data. Screens use `useApp` and never see the database. */
const db = new ChadDb();

type Undo = { kind: "food" | "set" | "skip" | "finish"; label: string; at: number; run: (now: number) => Promise<unknown> };
type Data = Omit<actions.Today, "settings" | "targets"> & { day: string; settings: Settings; targets: Targets };

function createActions(setUndo: (undo?: Undo) => void, setCelebrating: (on: boolean) => void, setProblem: (text?: string) => void) {
  /** Runs a change. A failed save is always shown, never swallowed. */
  async function run<T>(job: () => Promise<T>): Promise<T | undefined> {
    try {
      const result = await job();
      setProblem(undefined);
      return result;
    } catch (error) {
      console.error(error);
      setProblem("That couldn't be saved. Try again.");
    }
  }
  type Reversal = Undo["run"] | undefined;
  const undoable = async (kind: Undo["kind"], label: string, at: number, job: () => Promise<Reversal>) => {
    const reverse = await run(job);
    if (reverse) setUndo({ kind, label, at, run: reverse });
    return !!reverse;
  };

  return {
    finishSetup: (profile: Profile, kg: number, targets: Nutrition, source: Targets["source"]) => run(() => actions.finishSetup(db, profile, kg, targets, source, Date.now())),
    saveProfile: (profile: Profile, kg: number) => run(() => actions.saveProfile(db, profile, kg, Date.now())),
    saveTargets: (targets: Nutrition, source: Targets["source"]) => run(() => actions.saveTargets(db, targets, source, Date.now())),
    changeSettings: (changes: Partial<Pick<Settings, "theme" | "mascot">>) => run(() => actions.changeSettings(db, changes, Date.now())),

    logFood: (food: Food, meal: Meal, quantity: number) => {
      const now = Date.now();
      return undoable("food", `${food.name} added to ${meal}`, now, () => actions.logFood(db, food, meal, quantity, now));
    },
    toggleDayDone: () => { setUndo(); return run(() => actions.toggleDayDone(db, Date.now())); },

    startWorkout: () => { setUndo(); return run(() => actions.beginWorkout(db, Date.now())); },
    logSet: (at: Position, values: SetValues) => {
      const now = Date.now();
      return undoable("set", "Set logged", now, () => actions.recordSet(db, at, values, now));
    },
    addSet: () => { setUndo(); return run(() => actions.addWorkoutSet(db, Date.now())); },
    skipExercise: (name: string) => {
      const now = Date.now();
      return undoable("skip", `${name} skipped`, now, () => actions.skipWorkoutExercise(db, now));
    },
    // Neither of these clears the last undo: changing the rest doesn't make a logged set final.
    adjustRest: (seconds: number) => run(() => actions.moveRest(db, seconds, Date.now())),
    skipRest: () => run(() => actions.endRest(db, Date.now())),
    finishWorkout: async (name: string) => {
      const now = Date.now();
      if (await undoable("finish", `${name} finished`, now, () => actions.endWorkout(db, now))) setCelebrating(true);
    },
    celebrated: () => setCelebrating(false),

    /** Everything on the phone as one file's text. */
    makeBackup: () => createBackup(db, Date.now()),
    backupSaved: () => run(() => actions.changeSettings(db, { lastBackupAt: Date.now() }, Date.now())),
    readBackup,
    restore: async (backup: Backup) => {
      setUndo();
      return (await run(async () => { await restoreBackup(db, backup); return true; })) ?? false;
    },
  };
}

type Actions = ReturnType<typeof createActions>;
type Extras = { undoable?: Omit<Undo, "run">; undo: () => void; celebrating: boolean; problem?: string };
export type App = Data & Actions & Extras;

type Loaded =
  | { state: "loading" }
  | { state: "failed" }
  | { state: "new"; actions: Actions; problem?: string }
  | { state: "ready"; app: App };

const AppContext = createContext<Loaded>({ state: "loading" });

export function AppProvider({ children }: { children: ReactNode }) {
  const day = useDay();
  const [read, setRead] = useState<{ day: string; data: actions.Today } | "failed">();
  const [undoing, setUndo] = useState<Undo>();
  const [celebrating, setCelebrating] = useState(false);
  const [problem, setProblem] = useState<string>();
  const change = useMemo(() => createActions(setUndo, setCelebrating, setProblem), []);

  useEffect(() => {
    if (!day) return;
    const reading = liveQuery(() => actions.readToday(db, day)).subscribe({
      next: (data) => setRead({ day, data }),
      error: (error) => { console.error(error); setRead("failed"); },
    });
    return () => reading.unsubscribe();
  }, [day]);

  // Asks the phone not to clear this data when it runs low on space.
  useEffect(() => { navigator.storage?.persist?.().catch(() => {}); }, []);

  const undo = useCallback(() => {
    setUndo(undefined);
    setCelebrating(false);
    undoing?.run(Date.now()).catch((error) => { console.error(error); setProblem("That couldn't be undone. Try again."); });
  }, [undoing]);

  const value = useMemo<Loaded>(() => {
    if (read === "failed") return { state: "failed" };
    if (!read) return { state: "loading" };
    const { settings, targets, ...data } = read.data;
    if (!settings?.profile || !targets) return { state: "new", actions: change, problem };
    return { state: "ready", app: { ...data, day: read.day, settings, targets, ...change, undoable: undoing, undo, celebrating, problem } };
  }, [read, change, undoing, undo, celebrating, problem]);

  return <AppContext value={value}>{children}</AppContext>;
}

/** Before setup and while loading. Most screens should use `useApp`. */
export function useLoaded(): Loaded {
  return useContext(AppContext);
}

/** Works both before and after setup. */
export function useActions(): Actions {
  const loaded = useContext(AppContext);
  if (loaded.state === "ready") return loaded.app;
  if (loaded.state === "new") return loaded.actions;
  throw new Error("useActions needs loaded data");
}

/** The data and every way to change it. Only for screens shown once setup is done. */
export function useApp(): App {
  const loaded = useContext(AppContext);
  if (loaded.state !== "ready") throw new Error("useApp needs loaded data");
  return loaded.app;
}

function watchDay(listener: () => void) {
  const timer = setInterval(listener, 20_000);
  document.addEventListener("visibilitychange", listener);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", listener);
  };
}

/** Today in Manila. Moves on at midnight even if the app stays open. Empty in the prebuilt page. */
function useDay(): string {
  return useSyncExternalStore(watchDay, () => manilaDay(Date.now()), () => "");
}
