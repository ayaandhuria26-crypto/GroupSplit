"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

// Turns itself off while its form is sending, so a second click does nothing
// and slow connections don't look frozen.
export function SubmitButton({
  children,
  pendingText,
  className = "",
  label,
  name,
  value,
}: {
  children: ReactNode;
  pendingText: string;
  className?: string;
  // Read by screen readers when the visible text isn't enough on its own.
  label?: string;
  // For a form with more than one button: which one was pressed.
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      aria-label={label}
      className={`${className} disabled:cursor-not-allowed disabled:opacity-60`}
    >
      {pending ? pendingText : children}
    </button>
  );
}
