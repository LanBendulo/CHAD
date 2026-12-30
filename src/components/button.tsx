import type { ComponentProps } from "react";

const LOOKS = {
  /** One per screen. */
  main: "bg-action text-on-action font-semibold",
  quiet: "bg-raised text-ink font-medium",
  plain: "text-ink font-medium",
};

export const buttonLook = (look: keyof typeof LOOKS) =>
  `pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-body disabled:opacity-50 ${LOOKS[look]}`;

export function Button({ look = "quiet", className = "", ...props }: ComponentProps<"button"> & { look?: keyof typeof LOOKS }) {
  return <button type="button" className={`${buttonLook(look)} ${className}`} {...props} />;
}

/** Always needs a label, since it shows only an icon. */
export function IconButton({ label, className = "", ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`pressable inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink ${className}`}
      {...props}
    />
  );
}
