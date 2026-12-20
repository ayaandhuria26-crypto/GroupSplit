import { googleRequest } from "./googleClient.ts";

type ActivityResponse = { activities?: unknown[] };

// Returns how many recent activity records Google gives us for the file.
// Expected to be refused under drive.file alone; this test confirms it.
export async function countRecentActivity(accessToken: string, fileId: string): Promise<number> {
  const response = await googleRequest<ActivityResponse>(
    "https://driveactivity.googleapis.com/v2/activity:query",
    accessToken,
    { method: "POST", body: { itemName: `items/${fileId}`, pageSize: 10 } },
  );
  return response.activities?.length ?? 0;
}
