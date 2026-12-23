// While the Google project is in Testing mode, every connection stops working
// 7 days after it was made (SPEC section 4). Remind people two days before.
const CONNECTION_LIFETIME_DAYS = 7;
const REMIND_WITHIN_DAYS = 2;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type ConnectionHealth = "ok" | "expiring" | "expired";

export function connectionHealth(connectedAt: Date, now: Date = new Date()): ConnectionHealth {
  const remainingMs = connectedAt.getTime() + CONNECTION_LIFETIME_DAYS * MS_PER_DAY - now.getTime();
  if (remainingMs <= 0) return "expired";
  return remainingMs <= REMIND_WITHIN_DAYS * MS_PER_DAY ? "expiring" : "ok";
}
