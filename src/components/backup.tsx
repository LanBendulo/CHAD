"use client";

import { useRef, useState, type ChangeEvent } from "react";
import type { ReadResult } from "@/data/backup";
import { useActions, useLoaded } from "@/data/store";
import { fullDate, manilaDay } from "@/logic/day";
import { Button, buttonLook } from "./button";
import { Sheet } from "./sheet";

/** Opens the share sheet, or downloads the file where sharing isn't possible. False if I closed the share sheet. */
async function send(content: string): Promise<boolean> {
  const file = new File([content], `CHAD-backup-${manilaDay(Date.now())}.json`, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if ((error as Error).name === "AbortError") return false;
    }
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return true;
}

export function BackupButton({ children }: { children: string }) {
  const { makeBackup, backupSaved } = useActions();
  const [status, setStatus] = useState("");
  async function backUp() {
    try {
      if (await send(await makeBackup())) {
        await backupSaved();
        setStatus("Backup made.");
      } else setStatus("Backup canceled.");
    } catch (error) {
      console.error(error);
      setStatus("The backup couldn't be made. Try again.");
    }
  }
  return (
    <>
      <Button className="w-full" onClick={backUp}>{children}</Button>
      <p role="status" className="text-center text-caption text-muted">{status}</p>
    </>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

type Stage = { at: "choose"; problem?: string } | { at: "review" | "confirm"; result: Extract<ReadResult, { ok: true }>; problem?: string };

/** Check the file, show what's in it, offer a backup, ask, then replace. */
export function RestoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { readBackup, restore } = useActions();
  const loaded = useLoaded();
  const hasData = loaded.state === "ready";
  const training = hasData && loaded.app.workout?.status === "active";
  const [stage, setStage] = useState<Stage>({ at: "choose" });
  const busy = useRef(false);

  function close() {
    onClose();
    setStage({ at: "choose" });
  }

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const result = readBackup(await file.text());
    setStage(result.ok ? { at: "review", result } : { at: "choose", problem: result.problem });
  }

  async function replace() {
    if (stage.at === "choose" || busy.current) return;
    busy.current = true;
    const done = await restore(stage.result.backup);
    busy.current = false;
    if (done) close();
    else setStage({ ...stage, problem: "The restore didn't work. Your current data is unchanged." });
  }

  const summary = stage.at === "choose" ? undefined : stage.result.summary;
  return (
    <Sheet open={open} onClose={close} title="Restore" done="Cancel">
      <div className="pt-5">
        {training ? (
          <p className="pb-4">Finish your workout first, then restore.</p>
        ) : stage.at === "choose" ? (
          <>
            <p>Choose a CHAD backup file. You’ll see what’s in it before anything changes.</p>
            {stage.problem && <p role="alert" className="mt-4 font-semibold">{stage.problem}</p>}
            <label className={`${buttonLook("main")} mt-5 min-h-14 w-full cursor-pointer has-focus-visible:outline-3`}>
              Choose file
              <input type="file" accept=".json,application/json" className="sr-only" onChange={choose} />
            </label>
          </>
        ) : (
          <>
            {stage.at === "review" ? (
              <>
                <h3 className="text-section font-bold">Backup from {fullDate(summary!.exportedAt)}</h3>
                <ul className="mt-2 divide-y divide-line">
                  {[
                    plural(summary!.foodDays, "day of food logged", "days of food logged"),
                    plural(summary!.foods, "saved food"),
                    plural(summary!.weights, "weigh-in"),
                    plural(summary!.routines, "routine"),
                    plural(summary!.workouts, "workout"),
                  ].map((line) => <li key={line} className="py-2.5">{line}</li>)}
                </ul>
                {hasData && <div className="mt-4"><BackupButton>Back up current data first</BackupButton></div>}
                <Button look="main" className="mt-3 min-h-14 w-full" onClick={hasData ? () => setStage({ ...stage, at: "confirm" }) : replace}>{hasData ? "Continue" : "Restore this backup"}</Button>
              </>
            ) : (
              <>
                <h3 className="text-section font-bold">Replace everything on this phone?</h3>
                <p className="mt-2 text-muted">All current data in CHAD will be swapped for the backup from {fullDate(summary!.exportedAt)}. This can’t be undone.</p>
                <Button look="main" className="mt-6 min-h-14 w-full" onClick={replace}>Replace my data</Button>
                <Button look="plain" className="mt-2 w-full" onClick={() => setStage({ ...stage, at: "review" })}>Go back</Button>
              </>
            )}
            {stage.problem && <p role="alert" className="mt-4 text-center font-semibold">{stage.problem}</p>}
          </>
        )}
      </div>
    </Sheet>
  );
}
