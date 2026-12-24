"use client";

import { useSyncExternalStore } from "react";
import { menuItem } from "./styles";

// Only Chrome and Edge have this event, so TypeScript doesn't know it.
type InstallOffer = Event & { prompt(): Promise<unknown> };

// The browser offers it once, on whichever page is open, so it is kept here
// for the pages after that one.
let offer: InstallOffer | null = null;
const listeners = new Set<() => void>();

function setOffer(next: InstallOffer | null) {
  offer = next;
  listeners.forEach((listener) => listener());
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    // Chrome only lets us ask later if we stop its own pop-up now.
    event.preventDefault();
    setOffer(event as InstallOffer);
  });
  window.addEventListener("appinstalled", () => setOffer(null));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function InstallAppItem() {
  const available = useSyncExternalStore(
    subscribe,
    () => offer,
    () => null,
  );
  if (!available) return null;

  return (
    <button
      type="button"
      className={menuItem}
      onClick={() => {
        void available.prompt();
        setOffer(null);
      }}
    >
      Install the app
    </button>
  );
}
