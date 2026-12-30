"use client";

import { ChevronLeft, Ellipsis, Share } from "lucide-react";
import { useState } from "react";
import { useActions, useLoaded } from "@/data/store";
import type { Profile } from "@/data/types";
import { manilaDay } from "@/logic/day";
import { suggestTargets } from "@/logic/targets";
import { RestoreSheet } from "./backup";
import { Button, buttonLook } from "./button";
import { ProfileForm } from "./profile-form";
import { TargetsForm } from "./targets-form";
import { Tuko } from "./tuko";

/** The only address for real data. Data belongs to the exact address, so preview links would keep it apart. */
const HOME = "chad-tracker-five.vercel.app";

const installed = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const page = "mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 pt-[calc(var(--safe-top)+24px)] pb-[calc(var(--safe-bottom)+20px)]";

type Answers = { profile: Profile; kg: number };
type Step = { at: "install" } | { at: "about" } | ({ at: "targets" } & Answers) | ({ at: "change" } & Answers);

export function Welcome() {
  const { finishSetup } = useActions();
  const loaded = useLoaded();
  const [step, setStep] = useState<Step>(() => ({ at: installed() ? "about" : "install" }));
  const [answers, setAnswers] = useState<Answers>();
  const [day] = useState(() => manilaDay(Date.now()));
  const [restoring, setRestoring] = useState(false);
  const go = (next: Step) => { setStep(next); scrollTo(0, 0); };

  if (location.hostname.endsWith(".vercel.app") && location.hostname !== HOME) {
    return (
      <main className={`${page} justify-center text-center`}>
        <h1 className="text-title font-bold text-balance">This is a preview address</h1>
        <p className="mt-2 text-muted">Your data would stay behind here. Use the main one.</p>
        <a href={`https://${HOME}`} className={`${buttonLook("main")} mt-6 min-h-14 w-full`}>Open the main address</a>
      </main>
    );
  }

  if (step.at === "install") {
    return (
      <main className={page}>
        <Tuko pose="idle" className="size-28 self-center" />
        <h1 className="mt-3 text-title font-bold text-balance">Add CHAD to your Home Screen</h1>
        <p className="mt-2 text-muted">Do this before you log anything. The Home Screen app and Safari keep separate data, so nothing you enter here would carry over.</p>
        <ol className="mt-4 divide-y divide-line">
          {[
            <>Tap <Share aria-hidden className="mx-0.5 inline size-5 -translate-y-0.5" /> Share. If you don’t see it, tap <Ellipsis aria-hidden className="mx-0.5 inline size-5" /> first.</>,
            <>Choose <b className="font-semibold">Add to Home Screen</b>. You may need to scroll down.</>,
            <>If you see <b className="font-semibold">Open as Web App</b>, keep it on. Tap <b className="font-semibold">Add</b>.</>,
            <>Close Safari and open CHAD from your Home Screen.</>,
          ].map((text, i) => (
            <li key={i} className="flex min-h-14 items-center gap-4 py-3"><span aria-hidden className="number w-5 shrink-0 text-section font-bold">{i + 1}</span><span>{text}</span></li>
          ))}
        </ol>
        <p className="mt-3 text-caption text-muted">Install only from {HOME}.</p>
        <div className="flex-1" />
        <Button look="plain" className="mt-4 w-full" onClick={() => go({ at: "about" })}>Set up in Safari instead</Button>
      </main>
    );
  }

  if (step.at === "about") {
    return (
      <main className={page}>
        <h1 className="text-title font-bold">About you</h1>
        <p className="mt-1 mb-2 text-muted">CHAD uses this to estimate your daily calories. It stays on this phone.</p>
        <ProfileForm start={answers?.profile} startKg={answers?.kg} submit="See my targets" onSubmit={(profile, kg) => { setAnswers({ profile, kg }); go({ at: "targets", profile, kg }); }} />
        <Button look="plain" className="mt-2 w-full" onClick={() => setRestoring(true)}>Restore from a backup</Button>
        <RestoreSheet open={restoring} onClose={() => setRestoring(false)} />
      </main>
    );
  }

  const { profile, kg } = step;
  const suggestion = suggestTargets(profile, kg, day);
  const problem = loaded.state === "new" && loaded.problem;
  return (
    <main className={page}>
      <button type="button" className="pressable -ml-2 flex min-h-11 items-center self-start pr-3" onClick={() => go(step.at === "change" ? { ...step, at: "targets" } : { at: "about" })}><ChevronLeft aria-hidden />Back</button>
      <h1 className="mt-2 text-title font-bold">Your daily targets</h1>
      {step.at === "change" ? (
        <div className="mt-3"><TargetsForm start={suggestion} suggestion={suggestion} submit="Start using CHAD" onSubmit={(targets, source) => finishSetup(profile, kg, targets, source)} /></div>
      ) : (
        <>
          <p className="mt-6">
            <span className="number block text-hero font-bold">{suggestion.kcal.toLocaleString("en-US")}</span>
            <span className="text-muted">calories a day</span>
          </p>
          <p className="mt-4">{suggestion.why} You burn about {suggestion.maintenance.toLocaleString("en-US")} a day.</p>
          <dl className="mt-6 grid grid-cols-3 gap-4 border-y border-line py-4">
            {(["protein", "carbs", "fat"] as const).map((key) => (
              <div key={key}><dt className="text-caption text-muted capitalize">{key}</dt><dd><span className="number text-section font-bold">{suggestion[key]}</span> <span className="text-caption text-muted">g</span></dd></div>
            ))}
          </dl>
          <p className="mt-4 text-muted">This is an estimate. You can change it any time in Settings.</p>
          <div className="flex-1" />
          <Button look="main" className="mt-6 min-h-14 w-full" onClick={() => finishSetup(profile, kg, suggestion, "estimate")}>Start using CHAD</Button>
          <Button look="plain" className="mt-2 w-full" onClick={() => go({ ...step, at: "change" })}>Change these</Button>
        </>
      )}
      {problem && <p role="alert" className="mt-3 text-center">{problem}</p>}
    </main>
  );
}
