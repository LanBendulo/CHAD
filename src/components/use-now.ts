"use client";

import { useSyncExternalStore } from "react";

let now = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function tick() {
  now = Date.now();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    timer = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
      document.removeEventListener("visibilitychange", tick);
    }
  };
}

function read() {
  // Before the clock starts, refresh only a stale value. React needs repeated reads to match.
  if (!timer && Date.now() - now > 250) now = Date.now();
  return now;
}

/** The current time, four times a second, and at once when the phone is unlocked. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, read, () => 0);
}
