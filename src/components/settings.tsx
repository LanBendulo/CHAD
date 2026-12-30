"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useApp, useReady } from "@/data/store";
import type { Theme } from "@/data/types";

const THEMES: { id: Theme; name: string }[] = [
  { id: "system", name: "System" },
  { id: "dark", name: "Dark" },
  { id: "light", name: "Light" },
];

export function Settings() {
  const ready = useReady();
  const { theme, setTheme, mascot, setMascot } = useApp();
  return (
    <main className="mx-auto min-h-dvh max-w-[480px] px-5 pt-[calc(var(--safe-top)+8px)] pb-[calc(var(--tabbar)+var(--tabbar-bottom)+32px)]" aria-busy={!ready}>
      <Link href="/" className="pressable -ml-2 inline-flex min-h-11 items-center pr-3"><ChevronLeft aria-hidden />Today</Link>
      <h1 className="text-title font-bold">Settings</h1>
      {ready && (
        <div className="mt-6 divide-y divide-line">
          <fieldset className="pb-5">
            <legend className="mb-2 font-medium">Theme</legend>
            <div className="flex rounded-full bg-raised p-0.5">
              {THEMES.map(({ id, name }) => (
                <label key={id} className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full font-medium has-checked:bg-ink has-checked:text-bg has-focus-visible:outline-3 has-focus-visible:outline-ink">
                  <input type="radio" name="theme" className="sr-only" checked={theme === id} onChange={() => setTheme(id)} />{name}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex min-h-16 cursor-pointer items-center justify-between gap-4">
            <span className="font-medium">Show Tuko</span>
            <input
              type="checkbox"
              role="switch"
              checked={mascot}
              onChange={(event) => setMascot(event.target.checked)}
              className="relative h-8 w-13 shrink-0 cursor-pointer appearance-none rounded-full border-2 border-muted bg-raised transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-6 before:rounded-full before:bg-muted before:transition-[translate] checked:border-success checked:bg-success checked:before:translate-x-5 checked:before:bg-on-fill"
            />
          </label>
        </div>
      )}
    </main>
  );
}
