"use server";

import { listDevices, pushKeys, removeDevice, saveDevice, sendToDevice, type Device } from "@/backend/push/devices";
import { isPushAddress } from "@/backend/push/services";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { requireUser } from "@/middle/auth/session";
import { isDemoVisitor } from "@/middle/google/driveConnection";

const TEXT_MAX = 1000;
const isKey = (value: unknown): value is string => typeof value === "string" && /^[\w-]{10,200}$/.test(value);

// Called with what the browser gave out. False means that it didn't work.
export async function turnOnNotifications(device: Device): Promise<boolean> {
  const user = await requireUser("/settings");
  const { endpoint, p256dh, auth } = device ?? {};
  if (typeof endpoint !== "string" || endpoint.length > TEXT_MAX || !isPushAddress(endpoint)) return false;
  if (!isKey(p256dh) || !isKey(auth) || (await isDemoVisitor(user.id))) return false;

  return worked(() => saveDevice(user.id, { endpoint, p256dh, auth }));
}

export async function turnOffNotifications(endpoint: string): Promise<boolean> {
  await requireUser("/settings");
  if (typeof endpoint !== "string") return false;
  return worked(async () => removeDevice(await createSupabaseServerClient(), endpoint));
}

// Goes to all of this person's own devices, also at night: they asked for it.
export async function sendTestNotification(): Promise<boolean> {
  const user = await requireUser("/settings");
  const keys = pushKeys();
  if (!keys) return false;
  const text = JSON.stringify({ title: "It works", body: "This is how your group can reach you.", url: "/projects" });
  return worked(async () => {
    const devices = await listDevices([user.id]);
    const sent = await Promise.allSettled(devices.map((device) => sendToDevice(device, text, keys)));
    if (!sent.some(({ status }) => status === "fulfilled")) throw new Error("sendTestNotification: no device got it");
  });
}

async function worked(work: () => Promise<void>): Promise<boolean> {
  try {
    await work();
    return true;
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return false;
  }
}
