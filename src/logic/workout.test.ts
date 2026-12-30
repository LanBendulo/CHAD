import { describe, expect, it } from "vitest";
import type { Routine } from "@/data/types";
import { addSet, finishWorkout, logSet, nextRoutine, position, setCounts, skipExercise, startWorkout, suggestedValues } from "./workout";

const stamp = { id: "a", createdAt: 1000, updatedAt: 1000 };
const routine: Routine = {
  ...stamp,
  name: "Push day",
  order: 0,
  exercises: [
    { exerciseId: "bench", name: "Bench Press", repMin: 8, repMax: 10, restSec: 120, sets: [{}, {}], last: [{ kg: 60, reps: 9 }, { kg: 60, reps: 8 }] },
    { exerciseId: "press", name: "Overhead Press", repMin: 8, repMax: 10, restSec: 90, sets: [{}], last: [] },
  ],
};
const start = () => startWorkout(routine, "2026-12-30", stamp);

describe("live workout", () => {
  it("moves through sets and exercises, then stops", () => {
    let workout = start();
    expect(position(workout)).toEqual({ exercise: 0, set: 0 });
    workout = logSet(workout, { kg: 60, reps: 10 }, 5000);
    expect(position(workout)).toEqual({ exercise: 0, set: 1 });
    expect(workout.rest).toEqual({ startedAt: 5000, endsAt: 125_000 });
    workout = logSet(workout, { kg: 60, reps: 9 }, 6000);
    expect(position(workout)).toEqual({ exercise: 1, set: 0 });
    workout = logSet(workout, { kg: 35, reps: 8 }, 7000);
    expect(position(workout)).toBeNull();
    expect(workout.rest).toBeUndefined();
    expect(logSet(workout, { kg: 1, reps: 1 }, 8000)).toBe(workout);
  });

  it("never changes the routine it came from", () => {
    logSet(start(), { kg: 60, reps: 10 }, 5000);
    expect(routine.exercises[0]!.sets[0]).toEqual({});
  });

  it("offers this session's last set first, then last time's numbers", () => {
    const workout = start();
    expect(suggestedValues(workout.exercises[0]!, 1)).toEqual({ kg: 60, reps: 8 });
    const logged = logSet(workout, { kg: 62.5, reps: 7 }, 5000);
    expect(suggestedValues(logged.exercises[0]!, 1)).toEqual({ kg: 62.5, reps: 7 });
    expect(suggestedValues(workout.exercises[1]!, 0)).toEqual({ kg: 20, reps: 8 });
  });

  it("counts added sets, and drops the unfinished sets of a skipped exercise", () => {
    let workout = logSet(start(), { kg: 60, reps: 10 }, 5000);
    workout = addSet(workout, 0);
    expect(setCounts(workout.exercises)).toEqual({ done: 1, planned: 4 });
    workout = skipExercise(workout, 0);
    expect(setCounts(workout.exercises)).toEqual({ done: 1, planned: 2 });
    expect(position(workout)).toEqual({ exercise: 1, set: 0 });
  });

  it("keeps the day it started when it ends after midnight", () => {
    const done = finishWorkout(start(), 99_000_000);
    expect(done.day).toBe("2026-12-30");
    expect(done.endedAt).toBe(99_000_000);
    expect(done.status).toBe("done");
  });

  it("offers routines in order and starts over at the end", () => {
    const [a, b, c] = ["a", "b", "c"].map((id) => ({ ...routine, id }));
    const all = [a!, b!, c!];
    expect(nextRoutine(all)?.id).toBe("a");
    expect(nextRoutine(all, "a")?.id).toBe("b");
    expect(nextRoutine(all, "c")?.id).toBe("a");
    expect(nextRoutine(all, "deleted")?.id).toBe("a");
    expect(nextRoutine([])).toBeUndefined();
  });
});
