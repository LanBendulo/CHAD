"use client";

import { ChartLine, ChevronRight, Dumbbell, House, Plus, Scale, Utensils } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useApp, useLoaded, type App } from "@/data/store";
import type { Meal } from "@/data/types";
import { mealForTime } from "@/logic/day";
import { FoodSheet } from "./food-sheet";
import { Button } from "./button";
import { Sheet } from "./sheet";
import { useUpdates } from "./updates";
import { Welcome } from "./welcome";

const TABS = [
  { href: "/", name: "Today", icon: House },
  { href: "/train", name: "Train", icon: Dumbbell },
  { href: "/progress", name: "Progress", icon: ChartLine },
];

type Open = { sheet: "none" | "add" | "food"; meal: Meal; count: number };
type Sheets = { openAdd: () => void; openFood: (meal?: Meal) => void };

const SheetContext = createContext<Sheets | null>(null);

export function useSheets(): Sheets {
  const sheets = useContext(SheetContext);
  if (!sheets) throw new Error("useSheets needs Shell");
  return sheets;
}

/** Holds the page, tab bar and sheets. One value decides which sheet is open, so there is never more than one. */
export function Shell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open>({ sheet: "none", meal: "breakfast", count: 0 });
  const close = () => setOpen((o) => ({ ...o, sheet: "none" }));
  const path = usePathname();
  const fullScreen = path.startsWith("/workout");
  const loaded = useLoaded();
  const app = loaded.state === "ready" ? loaded.app : undefined;
  useTheme(loaded.state === "loading" ? undefined : app?.settings.theme ?? "dark");
  useKeyboardSpace();
  useUpdates({ workout: app?.workout?.status === "active", busy: !app || path.startsWith("/settings/") });

  // flushSync keeps the keyboard focus inside the tap, which iPhones need.
  const sheets = useMemo<Sheets>(() => ({
    openAdd: () => setOpen((o) => ({ ...o, sheet: "add" })),
    openFood: (meal) => flushSync(() => setOpen((o) => ({ sheet: "food", meal: meal ?? mealForTime(Date.now()), count: o.count + 1 }))),
  }), []);

  if (loaded.state === "loading") return <Loading />;
  if (loaded.state === "failed") return <Failed />;
  if (loaded.state === "new") return <Welcome />;
  return (
    <SheetContext value={sheets}>
      {children}
      {!fullScreen && <TabBar />}
      <Toast hidden={open.sheet !== "none"} raised={!fullScreen} />
      <AddSheet open={open.sheet === "add"} onClose={close} />
      <FoodSheet key={open.count} open={open.sheet === "food"} startMeal={open.meal} onClose={close} />
    </SheetContext>
  );
}

const plain = "mx-auto min-h-dvh max-w-[480px] px-5 pt-[calc(var(--safe-top)+8px)]";

function Loading() {
  return (
    <main className={plain} aria-busy="true">
      <p className="sr-only">Loading CHAD</p>
      <div className="mt-14 h-14 w-40 rounded-pad bg-raised" />
      <div className="mt-8 h-24 rounded-pad bg-raised" />
      <div className="mt-8 h-64 rounded-pad bg-raised" />
    </main>
  );
}

function Failed() {
  return (
    <main className={`${plain} flex flex-col items-center justify-center text-center`}>
      <h1 className="text-section font-bold">CHAD can’t open its storage</h1>
      <p className="mt-2 text-muted">Nothing has been deleted. Close the app fully, then open it again. If this keeps happening, make sure your iPhone has free space and that you’re not in Private Browsing.</p>
      <Button look="main" className="mt-6 min-h-14 w-full" onClick={() => location.reload()}>Try again</Button>
    </main>
  );
}

function useTheme(theme?: App["settings"]["theme"]) {
  useEffect(() => {
    if (!theme) return;
    // A copy outside the database, so the next launch starts in the right colors. See layout.tsx.
    localStorage.setItem("theme", theme);
    document.documentElement.dataset.theme = theme;
    const paint = () => document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(document.body).backgroundColor);
    paint();
    const system = matchMedia("(prefers-color-scheme: dark)");
    system.addEventListener("change", paint);
    return () => system.removeEventListener("change", paint);
  }, [theme]);
}

function useKeyboardSpace() {
  // iPhones draw the keyboard over the page, so sheets need extra room to scroll.
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const measure = () => {
      const covered = window.innerHeight - view.height;
      document.documentElement.style.setProperty("--keyboard", `${covered > 100 ? covered : 0}px`);
    };
    view.addEventListener("resize", measure);
    return () => view.removeEventListener("resize", measure);
  }, []);
}

function TabBar() {
  const path = usePathname();
  const { openAdd } = useSheets();
  return (
    <>
    {/* Fades the page out behind the floating controls, so no half-hidden buttons show through. */}
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-[calc(var(--tabbar)+var(--tabbar-bottom)+28px)] bg-linear-to-t from-bg from-55% to-transparent" />
    <div className="fixed inset-x-5 bottom-(--tabbar-bottom) z-20 mx-auto flex max-w-[440px] gap-2">
      <nav aria-label="Main" className="floating flex h-(--tabbar) flex-1 rounded-full p-1">
        {TABS.map(({ href, name, icon: Icon }) => {
          const here = href === "/" ? path === "/" || path.startsWith("/settings") : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={here ? "page" : undefined}
              className={`flex flex-1 flex-col items-center justify-center rounded-full text-[min(var(--text-caption),16px)] ${here ? "bg-raised font-semibold text-ink" : "text-muted"}`}
            >
              <Icon aria-hidden className="size-6" strokeWidth={here ? 2.4 : 1.9} />
              {name}
            </Link>
          );
        })}
      </nav>
      <button type="button" aria-label="Add" onClick={openAdd} className="pressable flex size-(--tabbar) shrink-0 items-center justify-center rounded-full bg-action text-on-action">
        <Plus aria-hidden className="size-7" strokeWidth={2.4} />
      </button>
    </div>
    </>
  );
}

function AddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { openFood } = useSheets();
  const { workout, routine, startWorkout } = useApp();
  const router = useRouter();
  const active = workout?.status === "active";

  async function train() {
    onClose();
    if (!active) await startWorkout();
    router.push("/workout");
  }

  const row = "pressable flex min-h-16 w-full items-center gap-4 text-left disabled:opacity-60";
  return (
    <Sheet open={open} onClose={onClose} title="Add">
      <ul className="divide-y divide-line">
        <li><button type="button" className={row} onClick={() => openFood()}><Utensils aria-hidden /><span className="flex-1 font-medium">Log food</span><ChevronRight aria-hidden className="text-muted" /></button></li>
        <li><button type="button" className={row} disabled><Scale aria-hidden /><span className="flex-1 font-medium">Log weight<span className="block text-caption font-normal text-muted">Arrives in Phase 3</span></span></button></li>
        <li><button type="button" className={row} disabled={!active && !routine} onClick={train}><Dumbbell aria-hidden /><span className="flex-1 font-medium">{active ? `Resume ${workout.name}` : "Start workout"}{!active && <span className="block text-caption font-normal text-muted">{routine?.name ?? "Arrives in Phase 4"}</span>}</span><ChevronRight aria-hidden className="text-muted" /></button></li>
      </ul>
    </Sheet>
  );
}

/** Undo for a few seconds after a change. Rest and the food sheet show their own. */
function Toast({ hidden, raised }: { hidden: boolean; raised: boolean }) {
  const { undoable, undo, problem } = useApp();
  const [expired, setExpired] = useState(0);
  const at = undoable && undoable.kind !== "set" ? undoable.at : 0;

  useEffect(() => {
    if (!at) return;
    const timer = setTimeout(() => setExpired(at), Math.max(0, at + 6000 - Date.now()));
    return () => clearTimeout(timer);
  }, [at]);

  const show = at !== 0 && at !== expired && !hidden;
  return (
    <div
      role="status"
      className={`pointer-events-none fixed inset-x-5 z-30 mx-auto max-w-[440px] ${raised ? "bottom-[calc(var(--tabbar)+var(--tabbar-bottom)+12px)]" : "top-[calc(var(--safe-top)+60px)]"}`}
    >
      {problem ? (
        <p className="enter pointer-events-auto flex min-h-13 items-center rounded-full bg-ink px-5 text-bg">{problem}</p>
      ) : show && (
        <div className="enter pointer-events-auto flex min-h-13 items-center justify-between gap-3 rounded-full bg-ink pr-2 pl-5 text-bg">
          <span className="min-w-0 truncate">{undoable!.label}</span>
          <button type="button" className="pressable min-h-11 shrink-0 px-4 font-semibold" onClick={undo}>Undo</button>
        </div>
      )}
    </div>
  );
}
