import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

// Developer mode only exists when the server has a DEMO_PASSWORD. There is no
// default: without one the login page doesn't exist and nothing opens it.

// Anything shorter could be guessed, so it counts as not set.
const SHORTEST = 12;

export type DemoMode = "off" | "password" | "open";

// With DEMO_OPEN=yes nobody has to type the password, for example while
// hackathon judges look at the site.
export function demoMode(): DemoMode {
  if (demoPassword() === null) return "off";
  return process.env.DEMO_OPEN?.trim().toLowerCase() === "yes" ? "open" : "password";
}

export function isDemoOn(): boolean {
  return demoMode() !== "off";
}

// Takes the same time for every wrong password, so the time says nothing about
// how close a guess was.
export function isDemoPassword(typed: string): boolean {
  const expected = demoPassword();
  return expected !== null && timingSafeEqual(digest(typed.trim()), digest(expected));
}

function demoPassword(): string | null {
  const password = process.env.DEMO_PASSWORD?.trim();
  if (!password) return null;
  if (password.length < SHORTEST) {
    console.error(`DEMO_PASSWORD has fewer than ${SHORTEST} characters, so developer mode stays off.`);
    return null;
  }
  return password;
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}
