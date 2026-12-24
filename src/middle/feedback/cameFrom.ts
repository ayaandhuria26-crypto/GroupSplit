import { safeNextPath } from "@/middle/auth/redirects";

// The page someone was on when they pressed "Send feedback".
export type CameFrom = { path: string; name: string };

const PAGES: [RegExp, string][] = [
  [/^\/$/, "Front page"],
  [/^\/projects$/, "Your projects"],
  [/^\/projects\/new$/, "New project"],
  [/^\/projects\/[^/]+$/, "Project overview"],
  [/^\/projects\/[^/]+\/tasks$/, "Tasks"],
  [/^\/projects\/[^/]+\/tasks\/new$/, "Add a task"],
  [/^\/projects\/[^/]+\/tasks\/[^/]+\/edit$/, "Edit a task"],
  [/^\/projects\/[^/]+\/files$/, "Files"],
  [/^\/projects\/[^/]+\/invite$/, "Invite your group"],
  [/^\/projects\/[^/]+\/settings$/, "Project settings"],
  [/^\/join(\/[^/]+)?$/, "Join a project"],
  [/^\/settings$/, "Your account"],
  [/^\/connectors$/, "Connectors"],
  [/^\/help$/, "Help"],
  [/^\/privacy$/, "Privacy"],
];

// Reads ?from= in the address. Anyone can write anything there, so only our own
// pages count. The team gets the page's name, never the project's id or code.
export function readCameFrom(raw: string | undefined): CameFrom | null {
  const path = safeNextPath(raw, "");
  const page = PAGES.find(([pattern]) => pattern.test(path));
  return page ? { path, name: page[1] } : null;
}
