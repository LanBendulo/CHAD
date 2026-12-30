import type { WorkoutExercise } from "@/data/types";
import { formatKg } from "@/logic/workout";

/** Toe-pad markers: outline for upcoming, thick outline for current, filled for done. */
export function SetMarkers({ exercise, current }: { exercise: WorkoutExercise; current: number }) {
  return (
    <ol className="flex flex-wrap gap-2" aria-label="Sets">
      {exercise.sets.map((set, i) => {
        const look = set.done
          ? "pad-fill bg-success text-on-fill"
          : i === current
            ? "border-3 border-ink text-ink"
            : "border border-muted text-muted";
        const state = set.done ? `done, ${formatKg(set.done.kg)} kg for ${set.done.reps}` : i === current ? "current" : "to do";
        return (
          <li
            key={i}
            aria-label={`Set ${i + 1}, ${state}`}
            aria-current={i === current ? "step" : undefined}
            className={`relative flex h-12 w-13 items-center justify-center overflow-hidden rounded-[50%_50%_40%_40%/62%_62%_34%_34%] ${look}`}
          >
            {set.done && (
              <svg viewBox="0 0 52 48" className="absolute inset-0 opacity-45" aria-hidden="true">
                <path d="M12 36 Q26 40 40 36 M15 41.5 Q26 45 37 41.5 M14 11 Q26 5 38 11" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
              </svg>
            )}
            <span className="number relative text-body font-bold" aria-hidden="true">{i + 1}</span>
          </li>
        );
      })}
    </ol>
  );
}
