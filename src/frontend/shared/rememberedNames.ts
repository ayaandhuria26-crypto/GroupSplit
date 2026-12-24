"use client";

import { useEffect } from "react";

// Names this tab has already shown, so a loading page can show them before the
// real page arrives. They stay in the tab's memory: nothing is saved on the
// computer, and signing out loads a new page, which clears them.
const names = new Map<string, string>();

function useRememberedName(key: string, name?: string): string | undefined {
  // Effects only run in the browser, so the server never keeps anyone's name.
  useEffect(() => {
    if (name) names.set(key, name);
  }, [key, name]);

  return name ?? names.get(key);
}

// Each gives back the name it was given, or else the last one it saw.
export const useViewerName = (name?: string) => useRememberedName("viewer", name);
export const useProjectName = (id: string, name?: string) => useRememberedName(`project ${id}`, name);

// For a list of projects: hands over a name before that project is opened.
export function RememberProjectName({ id, name }: { id: string; name: string }) {
  useProjectName(id, name);
  return null;
}
