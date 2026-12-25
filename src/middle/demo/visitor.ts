import "server-only";
import { getSessionUser } from "@/middle/auth/session";
import { isDemoVisitor } from "@/middle/google/driveConnection";

// Whether this page is for somebody who is looking around a made-up project.
// Nothing depends on it, so a page still opens when nobody can tell.
export async function isVisitingDemo(): Promise<boolean> {
  try {
    const user = await getSessionUser();
    return user !== null && (await isDemoVisitor(user.id));
  } catch (error) {
    console.error("Nobody could tell if this is a demo:", error instanceof Error ? error.message : error);
    return false;
  }
}
