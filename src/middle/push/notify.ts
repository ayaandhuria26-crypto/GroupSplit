import "server-only";
import { after } from "next/server";
import { listDevices, pushKeys, sendToDevice } from "@/backend/push/devices";
import { isQuietTime } from "@/middle/nudges/rules";

// What shows on somebody's phone or laptop. The url is a page of this site.
export type Notification = { title: string; body: string; url: string };

// Sends it after the page has its answer, so nobody waits for it.
export function notify(userIds: readonly string[], notification: Notification): void {
  if (userIds.length > 0 && pushKeys()) after(() => sendNow(userIds, notification));
}

// It's an extra: everything it says is on the site too, so a problem here
// never stops what somebody was doing.
export async function sendNow(userIds: readonly string[], notification: Notification, now = new Date()): Promise<void> {
  const keys = pushKeys();
  if (!keys || isQuietTime(now)) return;
  try {
    const devices = await listDevices(userIds);
    const sent = await Promise.allSettled(devices.map((device) => sendToDevice(device, JSON.stringify(notification), keys)));
    for (const result of sent) if (result.status === "rejected") console.error("Notification not sent:", String(result.reason));
  } catch (error) {
    console.error("Notifications not sent:", error instanceof Error ? error.message : error);
  }
}
