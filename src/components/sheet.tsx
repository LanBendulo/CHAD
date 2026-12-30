"use client";

import { useLayoutEffect, useRef, type PointerEvent, type ReactNode } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Left side of the header, such as Back. */
  leading?: ReactNode;
  /** Stays under the title while the rest scrolls. */
  top?: ReactNode;
  tall?: boolean;
  /** The closing button. "Cancel" when leaving means nothing happens. */
  done?: "Done" | "Cancel";
  children: ReactNode;
};

/** A bottom sheet. Drag the header down, tap outside, press Escape or tap Done to close it. */
export function Sheet({ open, onClose, title, leading, top, tall, done = "Done", children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ y: number; at: number; moving: boolean } | null>(null);

  // A layout effect, so focus lands inside the tap that opened the sheet. iPhones need that to show the keyboard.
  useLayoutEffect(() => {
    const el = dialog.current!;
    if (open && !el.open) {
      el.showModal();
      (el.querySelector<HTMLElement>("[data-autofocus]") ?? el).focus({ preventScroll: true });
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  function move(event: PointerEvent<HTMLElement>) {
    const start = drag.current;
    if (!start) return;
    const distance = event.clientY - start.y;
    if (!start.moving) {
      if (distance < 8) return;
      start.moving = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    dialog.current!.style.transition = "none";
    dialog.current!.style.translate = `0 ${Math.max(0, distance)}px`;
  }

  function release(event: PointerEvent<HTMLElement>) {
    const start = drag.current;
    drag.current = null;
    if (!start?.moving) return;
    dialog.current!.style.transition = "";
    dialog.current!.style.translate = "";
    const distance = event.clientY - start.y;
    const speed = distance / Math.max(1, event.timeStamp - start.at);
    if (event.type === "pointerup" && (distance > 140 || (distance > 30 && speed > 0.6))) onClose();
  }

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label={title}
      className={`sheet ${tall ? "h-full" : ""}`}
      // Closing from code also fires this, a moment later. By then another sheet may be open, so ignore it.
      onClose={() => open && onClose()}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <header
        className="shrink-0 touch-none border-b border-line px-5 pb-3"
        onPointerDown={(event) => { drag.current = { y: event.clientY, at: event.timeStamp, moving: false }; }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-line" />
        <div className="grid min-h-11 grid-cols-[1fr_auto_1fr] items-center">
          <div className="justify-self-start">{leading}</div>
          <h2 className="text-body font-semibold">{title}</h2>
          <button type="button" className="pressable min-h-11 min-w-11 justify-self-end text-body font-semibold" onClick={onClose}>{done}</button>
        </div>
        {top}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[calc(var(--safe-bottom)+var(--keyboard)+20px)]">{children}</div>
    </dialog>
  );
}
