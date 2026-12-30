"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * New versions download in the background and wait. They start only when the app is opened or put away,
 * and never during a workout. src/sw.js checks for a workout again before it switches.
 */
let registration: ServiceWorkerRegistration | undefined;
let waiting: ServiceWorker | null = null;
let foundAtLaunch = false;
let starting = false;
let lastCheck = 0;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

async function register() {
  if (registration || process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  const worker = navigator.serviceWorker;
  worker.addEventListener("controllerchange", () => { if (starting) location.reload(); else tell(); });
  registration = await worker.register("/sw.js", { updateViaCache: "none" });
  lastCheck = Date.now();
  waiting = registration.waiting;
  foundAtLaunch = !!waiting;
  registration.addEventListener("updatefound", () => {
    const next = registration!.installing;
    next?.addEventListener("statechange", () => {
      if (next.state !== "installed" || !worker.controller) return;
      waiting = next;
      tell();
    });
  });
  tell();
}

export function startUpdate() {
  if (!waiting || starting) return;
  starting = true;
  waiting.postMessage("start");
}

export function useUpdateReady(): boolean {
  return useSyncExternalStore(subscribe, () => waiting !== null, () => false);
}

/** True once every screen is stored on the phone. */
export function useOfflineReady(): boolean {
  return useSyncExternalStore(subscribe, () => !!navigator.serviceWorker?.controller, () => false);
}

/** `busy` is true on screens with a form. An open sheet counts too, so a restart never loses typing. */
export function useUpdates({ workout, busy }: { workout: boolean; busy: boolean }) {
  const ready = useUpdateReady();
  useEffect(() => { register().catch((error) => console.error(error)); }, []);

  useEffect(() => {
    if (ready && foundAtLaunch && !workout) startUpdate();
  }, [ready, workout]);

  useEffect(() => {
    function changed() {
      if (document.hidden) {
        if (!workout && !busy && !document.querySelector("dialog[open]")) startUpdate();
      } else if (!workout && Date.now() - lastCheck > 60_000) {
        lastCheck = Date.now();
        registration?.update().catch(() => {}); // Offline: try again next time.
      }
    }
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, [workout, busy]);
}
