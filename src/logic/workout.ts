import type { Routine, SetValues, Stamped, Workout, WorkoutExercise } from "@/data/types";

export type Position = { exercise: number; set: number };

export function startWorkout(routine: Routine, day: string, stamp: Stamped): Workout {
  return { ...stamp, name: routine.name, routineId: routine.id, status: "active", day, startedAt: stamp.createdAt, exercises: routine.exercises };
}

/** The routine after the last one done, in list order, back to the first after the end. */
export function nextRoutine(routines: Routine[], lastRoutineId?: string): Routine | undefined {
  const last = routines.findIndex((r) => r.id === lastRoutineId);
  return routines[(last + 1) % routines.length];
}

/** The next set to do, or null when everything is done or skipped. */
export function position(workout: Workout): Position | null {
  for (const [exercise, item] of workout.exercises.entries()) {
    if (item.skipped) continue;
    const set = item.sets.findIndex((s) => !s.done);
    if (set !== -1) return { exercise, set };
  }
  return null;
}

export function setCounts(exercises: WorkoutExercise[]): { done: number; planned: number } {
  let done = 0;
  let planned = 0;
  for (const item of exercises) {
    const finished = item.sets.filter((s) => s.done).length;
    done += finished;
    planned += item.skipped ? finished : item.sets.length;
  }
  return { done, planned };
}

/** Starting numbers for a set: this exercise's previous set, else the same set last time. */
export function suggestedValues(item: WorkoutExercise, set: number): SetValues {
  return item.sets[set - 1]?.done ?? item.last[set] ?? item.last.at(-1) ?? { kg: 20, reps: item.repMin };
}

function updateExercise(workout: Workout, index: number, change: (item: WorkoutExercise) => WorkoutExercise): Workout {
  return { ...workout, exercises: workout.exercises.map((item, i) => (i === index ? change(item) : item)) };
}

/** Saves the current set and starts the rest timer, unless it was the last one. */
export function logSet(workout: Workout, values: SetValues, now: number): Workout {
  const at = position(workout);
  if (!at) return workout;
  const next = updateExercise(workout, at.exercise, (item) => ({
    ...item,
    sets: item.sets.map((s, i) => (i === at.set ? { ...s, done: values } : s)),
  }));
  const restSec = workout.exercises[at.exercise]!.restSec;
  return { ...next, rest: position(next) ? { startedAt: now, endsAt: now + restSec * 1000 } : undefined };
}

export function addSet(workout: Workout, exercise: number): Workout {
  return updateExercise(workout, exercise, (item) => ({ ...item, sets: [...item.sets, {}] }));
}

export function skipExercise(workout: Workout, exercise: number): Workout {
  return { ...updateExercise(workout, exercise, (item) => ({ ...item, skipped: true })), rest: undefined };
}

export function finishWorkout(workout: Workout, now: number): Workout {
  return { ...workout, status: "done", endedAt: now, rest: undefined };
}

export function formatKg(kg: number): string {
  return String(Math.round(kg * 100) / 100);
}
