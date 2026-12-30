"use client";

import { ChevronDown, Ellipsis } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/data/store";
import type { Workout } from "@/data/types";
import { clock, secondsLeft, shareLeft } from "@/logic/rest";
import { formatKg, position, setCounts, suggestedValues, type Position } from "@/logic/workout";
import { Button, buttonLook, IconButton } from "./button";
import { GripWheel } from "./grip-wheel";
import { SetMarkers } from "./set-markers";
import { Sheet } from "./sheet";
import { Tuko } from "./tuko";
import { useNow } from "./use-now";

const page = "mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 pt-[calc(var(--safe-top)+8px)] pb-[calc(var(--safe-bottom)+12px)]";

export function LiveWorkout() {
  const { workout } = useApp();
  if (workout?.status !== "active") return <NoWorkout />;
  return <Active workout={workout} />;
}

function NoWorkout() {
  const { routine, startWorkout, settings: { mascot } } = useApp();
  return (
    <main className={`${page} items-center justify-center text-center`}>
      {mascot && <Tuko pose="idle" className="size-32" />}
      <h1 className="mt-4 text-section font-bold">No workout in progress</h1>
      <p className="mt-1 text-muted">{routine ? `${routine.name} is ready when you are.` : "You need a routine first. Routines arrive in Phase 4."}</p>
      {routine && <Button look="main" className="mt-6 min-h-14 w-full" onClick={startWorkout}>Start {routine.name}</Button>}
      <Link href="/" className={`${buttonLook("plain")} mt-2`}>Back to Today</Link>
    </main>
  );
}

function Active({ workout }: { workout: Workout }) {
  const now = useNow();
  const [more, setMore] = useState(false);
  const at = position(workout);
  const resting = at && workout.rest && secondsLeft(workout.rest, now) > 0;
  return (
    <main className={page}>
      <header className="grid min-h-11 grid-cols-[44px_1fr_44px] items-center">
        <Link href="/" aria-label="Back to Today, the workout keeps going" className="pressable -ml-2.5 inline-flex size-11 items-center justify-center rounded-full"><ChevronDown aria-hidden /></Link>
        <p className="text-center font-medium">{workout.name} <span className="number font-normal text-muted">{clock((now - workout.startedAt) / 1000)}</span></p>
        <IconButton label="More" className="-mr-2.5 justify-self-end" onClick={() => setMore(true)}><Ellipsis aria-hidden /></IconButton>
      </header>
      {!at ? <AllDone workout={workout} /> : resting ? <Rest workout={workout} at={at} now={now} /> : <SetEntry key={`${at.exercise}-${at.set}`} workout={workout} at={at} />}
      <More open={more} onClose={() => setMore(false)} workout={workout} at={at} />
    </main>
  );
}

/** Tuko never appears here. */
function SetEntry({ workout, at }: { workout: Workout; at: Position }) {
  const { logSet } = useApp();
  const exercise = workout.exercises[at.exercise]!;
  const [values, setValues] = useState(() => suggestedValues(exercise, at.set));
  const last = exercise.last[at.set];
  return (
    <div className="flex flex-1 flex-col" data-testid="set-entry">
      <div className="flex flex-1 flex-col justify-center gap-6 py-4">
        <div>
          <p className="text-caption text-muted">Exercise {at.exercise + 1} of {workout.exercises.length}</p>
          <h1 className="text-title font-bold text-balance">{exercise.name}</h1>
        </div>
        <SetMarkers exercise={exercise} current={at.set} />
        <dl className="flex divide-x divide-line">
          <div className="pr-6">
            <dt className="text-caption text-muted">Last time</dt>
            <dd className="number text-section font-semibold">{last ? `${formatKg(last.kg)} kg × ${last.reps}` : "None yet"}</dd>
          </div>
          <div className="pl-6">
            <dt className="text-caption text-muted">Target</dt>
            <dd className="number text-section font-semibold">{exercise.repMin} to {exercise.repMax} reps</dd>
          </div>
        </dl>
        <div className="grid grid-cols-[1.2fr_1fr] gap-3">
          <GripWheel label="Weight" unit="kg" ridge="left" min={0} max={500} step={2.5} value={values.kg} onChange={(kg) => setValues((v) => ({ ...v, kg }))} />
          <GripWheel label="Reps" unit="reps" ridge="right" whole min={0} max={100} step={1} value={values.reps} onChange={(reps) => setValues((v) => ({ ...v, reps }))} />
        </div>
      </div>
      <Button look="main" className="min-h-14 w-full" onClick={() => logSet(at, values)}>Log set</Button>
    </div>
  );
}

const TICKS = Array.from({ length: 60 }, (_, i) => i);

function Rest({ workout, at, now }: { workout: Workout; at: Position; now: number }) {
  const { adjustRest, skipRest, undoable, undo, settings: { mascot } } = useApp();
  const rest = workout.rest!;
  const next = workout.exercises[at.exercise]!;
  const plan = suggestedValues(next, at.set);
  return (
    <div className="flex flex-1 flex-col" data-testid="rest">
      <div className="flex min-h-11 items-center justify-center gap-1">
        {undoable?.kind === "set" && (
          <>
            <span className="text-muted">Set logged</span>
            <button type="button" className="pressable min-h-11 px-2 font-semibold underline underline-offset-4" onClick={undo}>Undo</button>
          </>
        )}
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-[calc(var(--ring)/10)] py-2">
        <h1 className="sr-only">Rest</h1>
        <div className={`relative size-(--ring) ${mascot ? "mt-18" : ""}`}>
          <svg viewBox="0 0 100 100" className="-rotate-90" aria-hidden="true">
            {/* The grip ridges, bent into a ring. They let go one by one. */}
            {TICKS.map((i) => (
              <path key={i} d="M89.5 50 H97.5" transform={`rotate(${-6 * i} 50 50)`} strokeWidth={2.8} strokeLinecap="round" className={`transition-colors ${i < shareLeft(rest, now) * TICKS.length ? "stroke-brand" : "stroke-line"}`} />
            ))}
          </svg>
          {mascot && <Tuko pose="resting" className="absolute bottom-[calc(100%-29px)] left-1/2 size-32 -translate-x-1/2" />}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span role="timer" aria-label="Rest left" className="number text-hero font-bold">{clock(secondsLeft(rest, now))}</span>
            <span className="text-muted">rest</span>
          </div>
        </div>
        <div className="flex gap-3">
          <Button aria-label="15 seconds less" onClick={() => adjustRest(-15)}>−15 s</Button>
          <Button aria-label="15 seconds more" onClick={() => adjustRest(15)}>+15 s</Button>
        </div>
        <div className="text-center">
          <p className="text-caption text-muted">Next, set {at.set + 1} of {next.sets.length}</p>
          <p className="text-section font-bold">{next.name}</p>
          <p className="number text-muted">{formatKg(plan.kg)} kg × {plan.reps}</p>
        </div>
      </div>
      <Button className="min-h-14 w-full" onClick={skipRest}>Skip rest</Button>
    </div>
  );
}

function useFinish(name: string) {
  const { finishWorkout } = useApp();
  const router = useRouter();
  return () => {
    router.push("/");
    finishWorkout(name);
  };
}

function AllDone({ workout }: { workout: Workout }) {
  const { undoable, undo, settings: { mascot } } = useApp();
  const finish = useFinish(workout.name);
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        {mascot && <Tuko pose="flexing" className="size-36" />}
        <h1 className="mt-4 text-title font-bold">All sets done</h1>
        <p className="text-muted">{setCounts(workout.exercises).done} sets logged</p>
        {undoable?.kind === "set" && <button type="button" className="pressable mt-2 min-h-11 px-4 font-semibold underline underline-offset-4" onClick={undo}>Undo last set</button>}
      </div>
      <Button look="main" className="min-h-14 w-full" onClick={finish}>Finish workout</Button>
    </div>
  );
}

function More({ open, onClose, workout, at }: { open: boolean; onClose: () => void; workout: Workout; at: Position | null }) {
  const { addSet, skipExercise } = useApp();
  const finish = useFinish(workout.name);
  const exercise = workout.exercises[at?.exercise ?? workout.exercises.length - 1]!;
  const items = [
    { name: `Add a set of ${exercise.name}`, run: addSet },
    ...(at ? [{ name: `Skip ${exercise.name}`, run: () => skipExercise(exercise.name) }] : []),
    { name: "Finish workout now", run: finish },
  ];
  return (
    <Sheet open={open} onClose={onClose} title="More">
      <ul className="divide-y divide-line">
        {items.map(({ name, run }) => (
          <li key={name}>
            <button type="button" className="pressable min-h-16 w-full text-left font-medium" onClick={() => { onClose(); run(); }}>{name}</button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
