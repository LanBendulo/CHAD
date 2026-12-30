"use client";

import { createContext, useContext, useMemo, useReducer, useSyncExternalStore, type ReactNode } from "react";
import { manilaDay } from "@/logic/day";
import { isDayComplete, mealName } from "@/logic/food";
import { adjustRest } from "@/logic/rest";
import { addSet, finishWorkout, logSet, position, skipExercise, startWorkout } from "@/logic/workout";
import { sampleEntries, sampleFoods, sampleRoutine, sampleTargets } from "@/sample-data";
import { newStamp } from "./stamp";
import type { DayMark, Entry, Food, Meal, Nutrition, Routine, SetValues, Stamped, Theme, Workout } from "./types";

/**
 * The data layer. Screens read and change data only through `useApp`.
 * Phase 1 keeps sample data in memory. Phase 2 swaps this for IndexedDB behind the same hook.
 */
type Data = {
  day: string;
  foods: Food[];
  entries: Entry[];
  mark?: DayMark;
  targets: Nutrition;
  routine: Routine;
  workout?: Workout;
  theme: Theme;
  mascot: boolean;
};

type Undo = { kind: "food" | "set" | "skip" | "finish"; label: string; at: number; previous: Data };
type State = { data: Data; undo?: Undo; celebrating: boolean };

type Action =
  | { type: "logFood"; food: Food; meal: Meal; quantity: number; stamp: Stamped }
  | { type: "toggleDayDone" }
  | { type: "startWorkout"; stamp: Stamped }
  | { type: "logSet"; values: SetValues; now: number }
  | { type: "addSet"; now: number }
  | { type: "skipExercise"; now: number }
  | { type: "adjustRest"; seconds: number; now: number }
  | { type: "skipRest"; now: number }
  | { type: "finishWorkout"; now: number }
  | { type: "undo" }
  | { type: "celebrated" }
  | { type: "setTheme"; theme: Theme }
  | { type: "setMascot"; mascot: boolean };

function initialState(): State {
  const day = manilaDay(Date.now());
  return {
    data: { day, foods: sampleFoods, entries: sampleEntries(day), targets: sampleTargets, routine: sampleRoutine, theme: "dark", mascot: true },
    celebrating: false,
  };
}

function reduce(state: State, action: Action): State {
  const { data } = state;
  const { workout } = data;
  const save = (changes: Partial<Data>, undo?: Omit<Undo, "previous">): State => ({
    ...state,
    data: { ...data, ...changes },
    undo: undo && { ...undo, previous: data },
  });
  const saveWorkout = (next: Workout, now: number, undo?: Omit<Undo, "previous" | "at">) =>
    save({ workout: { ...next, updatedAt: now } }, undo && { ...undo, at: now });

  switch (action.type) {
    case "logFood": {
      const { food, meal, quantity, stamp } = action;
      const now = stamp.createdAt;
      const entry: Entry = { ...stamp, day: data.day, meal, foodId: food.id, name: food.name, serving: food.serving, quantity, nutrition: food.nutrition };
      const foods = data.foods.map((f) => (f.id === food.id ? { ...f, lastUsedAt: now, lastQuantity: quantity, updatedAt: now } : f));
      return save({ foods, entries: [...data.entries, entry] }, { kind: "food", label: `${food.name} added to ${mealName(meal).toLowerCase()}`, at: now });
    }
    case "toggleDayDone":
      return save({ mark: isDayComplete(data.entries, data.mark) ? "incomplete" : "complete" });
    case "startWorkout":
      return save({ workout: startWorkout(data.routine, data.day, action.stamp) });
    case "logSet":
      return workout ? saveWorkout(logSet(workout, action.values, action.now), action.now, { kind: "set", label: "Set logged" }) : state;
    case "addSet": {
      if (!workout) return state;
      const at = position(workout)?.exercise ?? workout.exercises.length - 1;
      return saveWorkout(addSet(workout, at), action.now);
    }
    case "skipExercise": {
      const at = workout && position(workout);
      if (!workout || !at) return state;
      const label = `${workout.exercises[at.exercise]!.name} skipped`;
      return saveWorkout(skipExercise(workout, at.exercise), action.now, { kind: "skip", label });
    }
    case "adjustRest":
      if (!workout?.rest) return state;
      // Keeps the last undo: changing the rest doesn't make a logged set final.
      return { ...state, data: { ...data, workout: { ...workout, rest: adjustRest(workout.rest, action.seconds, action.now), updatedAt: action.now } } };
    case "skipRest":
      return workout ? { ...state, data: { ...data, workout: { ...workout, rest: undefined, updatedAt: action.now } } } : state;
    case "finishWorkout":
      return workout
        ? { ...saveWorkout(finishWorkout(workout, action.now), action.now, { kind: "finish", label: `${workout.name} finished` }), celebrating: true }
        : state;
    case "undo":
      return state.undo ? { data: state.undo.previous, celebrating: false } : state;
    case "celebrated":
      return { ...state, celebrating: false };
    case "setTheme":
      return save({ theme: action.theme });
    case "setMascot":
      return save({ mascot: action.mascot });
  }
}

function createActions(dispatch: (action: Action) => void) {
  return {
    logFood: (food: Food, meal: Meal, quantity: number) => dispatch({ type: "logFood", food, meal, quantity, stamp: newStamp(Date.now()) }),
    toggleDayDone: () => dispatch({ type: "toggleDayDone" }),
    startWorkout: () => dispatch({ type: "startWorkout", stamp: newStamp(Date.now()) }),
    logSet: (values: SetValues) => dispatch({ type: "logSet", values, now: Date.now() }),
    addSet: () => dispatch({ type: "addSet", now: Date.now() }),
    skipExercise: () => dispatch({ type: "skipExercise", now: Date.now() }),
    adjustRest: (seconds: number) => dispatch({ type: "adjustRest", seconds, now: Date.now() }),
    skipRest: () => dispatch({ type: "skipRest", now: Date.now() }),
    finishWorkout: () => dispatch({ type: "finishWorkout", now: Date.now() }),
    undo: () => dispatch({ type: "undo" }),
    celebrated: () => dispatch({ type: "celebrated" }),
    setTheme: (theme: Theme) => dispatch({ type: "setTheme", theme }),
    setMascot: (mascot: boolean) => dispatch({ type: "setMascot", mascot }),
  };
}

type App = Data & { undoable?: Omit<Undo, "previous">; celebrating: boolean } & ReturnType<typeof createActions>;

const AppContext = createContext<App | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reduce, undefined, initialState);
  const actions = useMemo(() => createActions(dispatch), []);
  const app = useMemo<App>(() => ({ ...state.data, undoable: state.undo, celebrating: state.celebrating, ...actions }), [state, actions]);
  return <AppContext value={app}>{children}</AppContext>;
}

export function useApp(): App {
  const app = useContext(AppContext);
  if (!app) throw new Error("useApp needs AppProvider");
  return app;
}

const never = () => () => {};

/** False in the prebuilt page and until the phone's own data is ready to show. */
export function useReady(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}
