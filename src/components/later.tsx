"use client";

import { useApp } from "@/data/store";
import { Tuko } from "./tuko";

/** Stands in for a tab until its phase is built. */
export function Later({ title, text }: { title: string; text: string }) {
  const { settings: { mascot } } = useApp();
  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 pt-[calc(var(--safe-top)+8px)] pb-[calc(var(--tabbar)+var(--tabbar-bottom)+32px)]">
      <h1 className="mt-11 text-title font-bold">{title}</h1>
      <div className="flex flex-1 flex-col items-center justify-center text-center text-muted">
        {mascot && <Tuko pose="idle" className="mb-4 size-32" />}
        <p>{text}</p>
      </div>
    </main>
  );
}
