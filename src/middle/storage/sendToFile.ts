import "server-only";
import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";

// Sends the browser on to a file that is kept somewhere else, or back to the
// page when there is no such file or the storage doesn't answer.
export async function sendToFile(request: NextRequest, findUrl: () => Promise<string | null>, back: string): Promise<NextResponse> {
  let url: string | null = null;
  try {
    url = await findUrl();
  } catch (error) {
    // Somebody who isn't signed in is on the way to the sign-in page.
    unstable_rethrow(error);
    console.error("A file could not be opened:", error instanceof Error ? error.message : error);
  }

  const response = NextResponse.redirect(url ?? new URL(back, request.url));
  // The address stops working after a minute, so nothing may remember it.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
