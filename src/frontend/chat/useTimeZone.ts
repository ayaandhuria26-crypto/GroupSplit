"use client";

import { useSyncExternalStore } from "react";

// The server can't know where the reader is, so it writes school time. Once the
// page runs in the browser, times are in the reader's own time zone.
const SCHOOL = "America/New_York";

const never = () => () => {};

export function useTimeZone(): string {
  return useSyncExternalStore(never, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => SCHOOL);
}
