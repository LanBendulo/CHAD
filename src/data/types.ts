/** On every record. Times are milliseconds. IDs are random UUIDs, except for records kept once per day or week, which use the date. */
export type Stamped = { id: string; createdAt: number; updatedAt: number };

/** Left behind when a record is deleted, so a future sync knows. Never shown or counted. */
export type Deletion = { id: string; table: string; recordId: string; deletedAt: number };

export type Sex = "female" | "male";
export type Activity = "sedentary" | "light" | "moderate" | "active" | "very";
export type Goal = "lose" | "maintain" | "gain";
/** Weight is not here: it lives in `weights`, one record per day. */
export type Profile = { sex: Sex; age: number; /** The day that age was given, so it can grow. */ ageDay: string; heightCm: number; activity: Activity; goal: Goal };

/** One record, with the ID "app". */
export type Settings = Stamped & { profile?: Profile; theme: Theme; mascot: boolean; lastBackupAt?: number };

/** Applies from `day` until a newer record, so past days keep the target they had. */
export type Targets = Stamped & Nutrition & { day: string; source: "estimate" | "manual" | "adaptive" };

/** `id` is the date. */
export type Weight = Stamped & { kg: number };
/** `id` is the date. */
export type Day = Stamped & { mark: DayMark };

export type Meal = "breakfast" | "lunch" | "dinner" | "snacks";
export type Nutrition = { kcal: number; protein: number; carbs: number; fat: number };

export type Food = Stamped & {
  name: string;
  serving: string;
  nutrition: Nutrition;
  favorite: boolean;
  /** Set once the food has been logged. */
  lastUsedAt?: number;
  lastQuantity?: number;
};

/** `nutrition` is a copy per serving, so editing a food never changes past days. */
export type Entry = Stamped & {
  day: string;
  meal: Meal;
  foodId?: string;
  name: string;
  serving: string;
  quantity: number;
  nutrition: Nutrition;
};

/** The user's own choice for a day. Without one, the app decides from the meals logged. */
export type DayMark = "complete" | "incomplete";

export type SetValues = { kg: number; reps: number };
export type WorkoutSet = { done?: SetValues };

export type WorkoutExercise = {
  /** Built-in exercises use the package's name for them; my own use a UUID. */
  exerciseId: string;
  name: string;
  repMin: number;
  repMax: number;
  restSec: number;
  sets: WorkoutSet[];
  /** Sets from the last workout with this exercise. */
  last: SetValues[];
  skipped?: boolean;
};

export type Routine = Stamped & { name: string; order: number; exercises: WorkoutExercise[] };

export type Workout = Stamped & {
  name: string;
  routineId?: string;
  status: "active" | "done";
  /** The day it started, even if it ends after midnight. */
  day: string;
  startedAt: number;
  endedAt?: number;
  rest?: { startedAt: number; endsAt: number };
  exercises: WorkoutExercise[];
};

export type Theme = "dark" | "light" | "system";
