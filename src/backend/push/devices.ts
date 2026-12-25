import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "../supabase/admin";
import { encryptFor, senderHeader, type PushKeys } from "./encrypt";
import { isPushAddress } from "./services";

// A browser that somebody turned notifications on in.
export type Device = { endpoint: string; p256dh: string; auth: string };

const WAIT_MS = 5000;
// If a phone is off, the service keeps trying for this long.
const KEEP_SECONDS = 12 * 60 * 60;

// Null when the server has no keys. Then nobody is offered notifications.
export function pushKeys(): PushKeys | null {
  const publicKey = process.env.PUSH_PUBLIC_KEY?.trim();
  const privateKey = process.env.PUSH_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, contact: `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "localhost"}` };
}

// On a shared laptop the newest person gets the notifications, not both.
export async function saveDevice(userId: string, { endpoint, p256dh, auth }: Device): Promise<void> {
  const { error } = await createSupabaseAdminClient()
    .from("push_devices")
    .upsert({ user_id: userId, endpoint, p256dh, auth }, { onConflict: "endpoint" });
  if (error) throw new Error(`saveDevice: ${error.message}`);
}

export async function removeDevice(supabase: SupabaseClient, endpoint: string): Promise<void> {
  const { error } = await supabase.from("push_devices").delete().eq("endpoint", endpoint);
  if (error) throw new Error(`removeDevice: ${error.message}`);
}

export async function listDevices(userIds: readonly string[]): Promise<Device[]> {
  if (userIds.length === 0) return [];
  const { data, error } = await createSupabaseAdminClient()
    .from("push_devices")
    .select("endpoint, p256dh, auth")
    .in("user_id", [...userIds])
    .returns<Device[]>();
  if (error) throw new Error(`listDevices: ${error.message}`);
  return data ?? [];
}

export async function sendToDevice(device: Device, text: string, keys: PushKeys): Promise<void> {
  if (!isPushAddress(device.endpoint)) return;
  const response = await fetch(device.endpoint, {
    method: "POST",
    headers: {
      Authorization: senderHeader(device.endpoint, keys),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(KEEP_SECONDS),
      Urgency: "high",
    },
    body: new Uint8Array(encryptFor(device, text)),
    redirect: "error",
    signal: AbortSignal.timeout(WAIT_MS),
  });

  // The person turned them off in the browser, or signed out.
  if (response.status === 404 || response.status === 410) await removeDevice(createSupabaseAdminClient(), device.endpoint);
  else if (!response.ok) throw new Error(`sendToDevice: ${response.status} from ${new URL(device.endpoint).host}`);
}
