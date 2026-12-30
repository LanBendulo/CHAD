"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useApp } from "@/data/store";
import type { Theme } from "@/data/types";
import { fullDate } from "@/logic/day";
import { suggestTargets } from "@/logic/targets";
import { BackupButton, RestoreSheet } from "./backup";
import { Button } from "./button";
import { Segments } from "./fields";
import { ProfileForm } from "./profile-form";
import { TargetsForm } from "./targets-form";
import { startUpdate, useOfflineReady, useUpdateReady } from "./updates";

const THEMES: { id: Theme; name: string }[] = [{ id: "system", name: "System" }, { id: "dark", name: "Dark" }, { id: "light", name: "Light" }];

function Page({ title, back, children }: { title: string; back: { href: string; name: string }; children: ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-[480px] px-5 pt-[calc(var(--safe-top)+8px)] pb-[calc(var(--tabbar)+var(--tabbar-bottom)+80px)]">
      <Link href={back.href} className="pressable -ml-2 inline-flex min-h-11 items-center pr-3"><ChevronLeft aria-hidden />{back.name}</Link>
      <h1 className="text-title font-bold">{title}</h1>
      {children}
    </main>
  );
}

function Go({ href, name, value }: { href: string; name: string; value: string }) {
  return (
    <Link href={href} className="pressable flex min-h-14 items-center gap-2 border-b border-line">
      <span className="flex-1 font-medium">{name}</span><span className="number text-muted">{value}</span><ChevronRight aria-hidden className="text-muted" />
    </Link>
  );
}

export function Settings() {
  const { settings, targets, weight, changeSettings, workout } = useApp();
  const [restoring, setRestoring] = useState(false);
  return (
    <Page title="Settings" back={{ href: "/", name: "Today" }}>
      <div className="mt-3">
        <Go href="/settings/targets" name="Daily targets" value={`${targets.kcal.toLocaleString("en-US")} kcal`} />
        <Go href="/settings/details" name="Your details" value={weight ? `${weight.kg} kg` : ""} />
        <Segments label="Theme" options={THEMES} value={settings.theme} onChange={(theme) => changeSettings({ theme })} />
        <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 border-t border-line">
          <span className="font-medium">Show Tuko</span>
          <input
            type="checkbox"
            role="switch"
            checked={settings.mascot}
            onChange={(event) => changeSettings({ mascot: event.target.checked })}
            className="relative h-8 w-13 shrink-0 cursor-pointer appearance-none rounded-full border-2 border-muted bg-raised transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-6 before:rounded-full before:bg-muted before:transition-[translate] checked:border-success checked:bg-success checked:before:translate-x-5 checked:before:bg-on-fill"
          />
        </label>
      </div>

      <section className="mt-8">
        <h2 className="text-section font-bold">Backup</h2>
        <p className="mt-1 mb-4 text-muted">
          {settings.lastBackupAt ? `Last backup: ${fullDate(settings.lastBackupAt)}.` : "No backup yet."} Your data is only on this phone, so keep a copy somewhere safe, such as Files or email.
        </p>
        <BackupButton>Back up now</BackupButton>
        <Button look="plain" className="mt-1 w-full" onClick={() => setRestoring(true)}>Restore from a backup</Button>
        <RestoreSheet open={restoring} onClose={() => setRestoring(false)} />
      </section>

      <AppStatus training={workout?.status === "active"} />
    </Page>
  );
}

function AppStatus({ training }: { training: boolean }) {
  const offline = useOfflineReady();
  const update = useUpdateReady();
  const [kept, setKept] = useState<boolean>();
  useEffect(() => { navigator.storage?.persisted?.().then(setKept, () => {}); }, []);
  return (
    <section className="mt-8">
      <h2 className="text-section font-bold">App</h2>
      <dl className="mt-1 divide-y divide-line">
        <div className="flex min-h-12 items-center justify-between gap-4"><dt>Works offline</dt><dd className="text-muted">{offline ? "Ready" : "Not yet, needs internet once"}</dd></div>
        {kept !== undefined && <div className="flex min-h-12 items-center justify-between gap-4"><dt>Storage</dt><dd className="text-muted">{kept ? "Protected" : "Not protected, back up often"}</dd></div>}
      </dl>
      {update && (training
        ? <p className="mt-3 text-muted">A new version is ready. It waits until your workout is finished.</p>
        : <Button className="mt-3 w-full" onClick={startUpdate}>Update CHAD now</Button>)}
    </section>
  );
}

const back = { href: "/settings", name: "Settings" };

export function TargetSettings() {
  const { targets, settings, weight, day, saveTargets } = useApp();
  const router = useRouter();
  const suggestion = suggestTargets(settings.profile!, weight?.kg ?? 70, day);
  return (
    <Page title="Daily targets" back={back}>
      <p className="mt-1 mb-2 text-muted">Changes start today. Past days keep the targets they had.</p>
      <TargetsForm start={targets} suggestion={suggestion} submit="Save targets" onSubmit={async (next, source) => { await saveTargets(next, source); router.push("/settings"); }} />
    </Page>
  );
}

export function DetailSettings() {
  const { settings, weight, saveProfile } = useApp();
  const router = useRouter();
  return (
    <Page title="Your details" back={back}>
      <p className="mt-1 mb-2 text-muted">Saving updates the suggestion, not your targets. You choose whether to use it next.</p>
      <ProfileForm start={settings.profile} startKg={weight?.kg} submit="Save and see suggestion" onSubmit={async (profile, kg) => { await saveProfile(profile, kg); router.push("/settings/targets"); }} />
    </Page>
  );
}
