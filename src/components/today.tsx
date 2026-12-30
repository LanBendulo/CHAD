"use client";

import { Apple, Moon, Plus, Settings, Sun, Sunrise } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { backupDue } from "@/data/backup";
import { useApp } from "@/data/store";
import type { Entry } from "@/data/types";
import { dayTitle } from "@/logic/day";
import { daySentence, isDayComplete, mainMealsLogged, MEALS, totals, type Training } from "@/logic/food";
import { setCounts } from "@/logic/workout";
import { Button, IconButton } from "./button";
import { GripBar } from "./grip-bar";
import { MacroLines } from "./macro-lines";
import { useSheets } from "./shell";
import { Tuko, type TukoPose } from "./tuko";
import { useNow } from "./use-now";

const page = "mx-auto max-w-[480px] pt-[calc(var(--safe-top)+8px)] pr-5 pb-[calc(var(--tabbar)+var(--tabbar-bottom)+80px)] pl-12";

export function Today() {
  const app = useApp();
  const { entries, mark, targets, routine, workout, celebrating, celebrated, settings } = app;
  const router = useRouter();
  const now = useNow();

  const eaten = totals(entries);
  const left = Math.round(targets.kcal - eaten.kcal);
  const foodDone = isDayComplete(entries, mark);
  const plan = workout ?? routine;
  const counts = setCounts(plan?.exercises ?? []);
  const training: Training | undefined = plan && { name: plan.name, state: workout ? workout.status : "next" };
  const remind = backupDue(settings.lastBackupAt, settings.createdAt, now);

  useEffect(() => {
    if (!celebrating) return;
    const timer = setTimeout(celebrated, 1800);
    return () => clearTimeout(timer);
  }, [celebrating, celebrated]);

  const pose: TukoPose = celebrating ? "celebrating" : training?.state !== "done" ? "clinging" : foodDone ? "sleeping" : "flexing";

  async function train() {
    if (!workout) await app.startWorkout();
    router.push("/workout");
  }

  return (
    <>
      <GripBar
        meals={mainMealsLogged(entries).length}
        foodDone={foodDone}
        training={{
          name: "Training",
          label: training?.state === "done" ? "Training done" : training?.state === "active" ? `Training ${counts.done} of ${counts.planned}` : "Training",
          value: training?.state === "done" ? 1 : counts.done,
          max: training?.state === "done" ? 1 : counts.planned,
        }}
      />
      <main className={page}>
        <header className="flex min-h-11 items-center justify-between gap-2">
          <h1 className="font-medium text-muted">{dayTitle(now)}</h1>
          <Link href="/settings" aria-label="Settings" className="pressable -mr-2.5 inline-flex size-11 shrink-0 items-center justify-center rounded-full"><Settings aria-hidden /></Link>
        </header>

        <p className="mt-3">
          <span className="number block text-hero font-bold" data-testid="calories">{Math.abs(left).toLocaleString("en-US")}</span>
          <span className="text-muted">{left >= 0 ? "calories left" : "calories over target"}</span>
        </p>

        <div className={`mt-3 flex min-h-26 items-center gap-3 ${!settings.mascot ? "" : pose === "clinging" ? "-ml-[42px]" : "-ml-2"}`}>
          {settings.mascot && <Tuko pose={pose} className="relative z-10 size-26 shrink-0" />}
          <p data-testid="sentence">{daySentence(entries, mark, training)}</p>
        </div>

        <section className="mt-3" aria-label="Macros"><MacroLines eaten={eaten} targets={targets} /></section>

        {remind && (
          <Link href="/settings" className="mt-4 -mb-2 flex min-h-11 items-center text-caption text-muted">
            <span>{settings.lastBackupAt ? "Your last backup is over a week old." : "You have no backup yet."} <span className="font-semibold text-ink underline underline-offset-4">Back up</span></span>
          </Link>
        )}

        {/* One raised layer for the day's log. It runs off the right edge and the bottom. */}
        <div className="-mr-5 mt-6 -mb-[calc(var(--tabbar)+var(--tabbar-bottom)+80px)] -ml-3 rounded-tl-sheet border-t border-l border-line bg-surface pt-5 pr-5 pb-[calc(var(--tabbar)+var(--tabbar-bottom)+80px)] pl-5">
        <section>
          <h2 className="text-section font-bold">Meals</h2>
          <ul className="mt-1 divide-y divide-line">
            {MEALS.map(({ id, name }) => <MealRow key={id} meal={id} name={name} entries={entries.filter((e) => e.meal === id)} />)}
          </ul>
          <Button className="mt-3 w-full" aria-pressed={foodDone} onClick={app.toggleDayDone}>{foodDone ? "Mark food as not done" : "Done for today"}</Button>
        </section>

        <section className="mt-9">
          <h2 className="text-section font-bold">{training?.name ?? "Training"}</h2>
          {!training ? (
            <p className="mt-1 text-muted">No routine yet. Routines arrive in Phase 4.</p>
          ) : training.state === "next" ? (
            <ul className="mt-1 divide-y divide-line">
              {plan!.exercises.map((e) => (
                <li key={e.exerciseId} className="flex justify-between gap-3 py-2.5">{e.name}<span className="shrink-0 text-muted"><span className="number">{e.sets.length}</span> sets</span></li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-muted">{training.state === "done" ? `Finished. ${counts.done} sets.` : `In progress. ${counts.done} of ${counts.planned} sets.`}</p>
          )}
          {training && training.state !== "done" && <Button className="mt-3 w-full" onClick={train}>{training.state === "active" ? "Resume workout" : "Start workout"}</Button>}
        </section>
        </div>
      </main>
    </>
  );
}

const MEAL_ICONS = { breakfast: Sunrise, lunch: Sun, dinner: Moon, snacks: Apple };

function MealRow({ meal, name, entries }: { meal: Entry["meal"]; name: string; entries: Entry[] }) {
  const { openFood } = useSheets();
  const Icon = MEAL_ICONS[meal];
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-full border ${entries.length ? "border-raised bg-raised text-ink" : "border-line text-muted"}`}><Icon aria-hidden className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <h3 className="font-medium">{name}</h3>
        <p className="truncate text-caption text-muted">{entries.length ? entries.map((e) => e.name).join(", ") : "Nothing yet"}</p>
      </div>
      {entries.length > 0 && <span><span className="number font-semibold">{Math.round(totals(entries).kcal)}</span> <span className="text-caption text-muted">kcal</span></span>}
      <IconButton label={`Add food to ${name.toLowerCase()}`} className="-mr-2.5 text-muted" onClick={() => openFood(meal)}><Plus aria-hidden /></IconButton>
    </li>
  );
}
