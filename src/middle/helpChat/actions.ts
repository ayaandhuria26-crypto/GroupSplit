"use server";

import { loadProjectFacts, type ProjectFacts } from "./facts";

// The question itself is never sent. The browser only asks for the board.
export async function projectFactsAction(projectId: string): Promise<ProjectFacts | null> {
  return loadProjectFacts(projectId);
}
