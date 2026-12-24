"use client";

import { useEffect, useRef, type ReactNode } from "react";

// A small dropdown. <details> opens it even before the page's scripts load;
// the script only adds closing: on Escape, on a click somewhere else, when the
// Tab key leaves it, and when a link in it is chosen.
export function Menu({ label, trigger, children }: { label: string; trigger: ReactNode; children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || !menu.current?.open) return;
      menu.current.open = false;
      menu.current.querySelector("summary")?.focus();
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <details
      ref={menu}
      className="menu group/menu relative print:hidden"
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next)) event.currentTarget.open = false;
      }}
      onClick={(event) => {
        if ((event.target as Element).closest("a")) event.currentTarget.open = false;
      }}
    >
      <summary
        aria-label={label}
        className="flex min-h-11 min-w-11 list-none items-center justify-center rounded-lg [&::-webkit-details-marker]:hidden"
      >
        {trigger}
      </summary>
      <div className="menu-panel absolute top-full right-0 z-20 mt-1 w-60 rounded-xl border border-border bg-background p-1.5 text-foreground shadow-lg">
        {children}
      </div>
    </details>
  );
}
