import { NextRequest, type NextResponse } from "next/server";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as connectDrive } from "@/app/api/google/connect/route";
import { GET as finishDrive } from "@/app/api/google/callback/route";
import { GET as finishSignIn } from "@/app/auth/callback/route";
import { GET as startSignIn } from "@/app/auth/google/route";
import OnboardingRoute from "@/app/onboarding/page";
import { POST as skipDrive } from "@/app/onboarding/skip/route";
import SignInRoute from "@/app/signin/page";
import InviteRoute from "./[code]/page";

// Follows an invite link through the real pages and routes, one stop at a time.
// Only Google and the database are replaced.

const SITE = "https://groupsplit.example";
const INVITE = "/join/7F3A-09BC";

const world = vi.hoisted(() => ({ signedIn: false, driveConnected: false }));

class Redirected extends Error {
  constructor(readonly to: string) {
    super(`Redirected to ${to}`);
  }
}

vi.mock("next/navigation", async (original) => ({
  ...(await original<object>()),
  redirect: (to: string) => {
    throw new Redirected(to);
  },
}));
vi.mock("next/server", async (original) => ({ ...(await original<object>()), connection: async () => {} }));
vi.mock("@/backend/env", async (original) => ({ ...(await original<object>()), publicSupabaseEnv: () => ({}) }));
vi.mock("@/backend/google/config", async (original) => ({
  ...(await original<object>()),
  googleOAuthConfig: () => ({ clientId: "test", clientSecret: "test" }),
}));
vi.mock("@/backend/google/oauth", async (original) => ({
  ...(await original<object>()),
  exchangeCodeForIdToken: async () =>
    `head.${Buffer.from(JSON.stringify({ email: "maya@example.com", email_verified: true })).toString("base64url")}.signature`,
  exchangeAuthorizationCode: async () => ({
    accessToken: "a",
    refreshToken: "r",
    scopes: ["https://www.googleapis.com/auth/drive.file"],
    expiresAt: new Date(),
  }),
}));
vi.mock("@/backend/google/tokenStore", () => ({
  getGoogleConnection: async () => (world.driveConnected ? { connectedAt: new Date() } : null),
  saveGoogleTokens: async () => {
    world.driveConnected = true;
  },
}));
vi.mock("@/backend/supabase/server", () => {
  const user = { id: "u1", email: "maya@example.com" };
  return {
    createSupabaseServerClient: async () => ({
      auth: {
        getUser: async () => ({ data: { user: world.signedIn ? user : null }, error: null }),
        signInWithIdToken: async () => {
          world.signedIn = true;
          return { data: { user }, error: null };
        },
      },
      // Whether this person is a demo visitor.
      from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { is_demo: false }, error: null }) }) }) }),
    }),
  };
});

beforeEach(() => {
  world.signedIn = false;
  world.driveConnected = false;
  vi.unstubAllEnvs();
});

describe("opening an invite link while signed out", () => {
  it("comes back to the invite after signing in and skipping Drive", async () => {
    const onboarding = await signInFrom("/join/7f3a09bc");
    expect(onboarding).toBe("/onboarding?next=%2Fjoin%2F7F3A-09BC");

    const { skipAction, invited } = await open(OnboardingRoute, onboarding);
    expect(invited).toBe(true);

    const skipped = await skipDrive(
      new NextRequest(SITE + skipAction, { method: "POST", headers: { origin: SITE } }),
    );
    expect(pathOf(skipped)).toBe(INVITE);
  });

  it("comes back to the invite after connecting Drive", async () => {
    const { connectHref } = await open(OnboardingRoute, await signInFrom(INVITE));

    const back = await throughGoogle(connectDrive, finishDrive, connectHref);
    expect(back).toBe(INVITE);
  });

  it("skips the Drive step for someone who has connected it before", async () => {
    world.driveConnected = true;
    expect(await signInFrom(INVITE)).toBe(INVITE);
  });

  it("turns away someone who isn't a tester, before they get an account", async () => {
    vi.stubEnv("TESTERS", "leo@example.com");
    expect(await signInFrom(INVITE)).toBe("/signin?error=closed&next=%2Fjoin%2F7F3A-09BC");
    expect(world.signedIn).toBe(false);
  });

  it("shows the invite itself once signed in", async () => {
    world.signedIn = true;
    const page = await InviteRoute({ params: Promise.resolve({ code: "7f3a09bc" }) }).catch(redirectTarget);
    expect(page).toHaveProperty("props.code", "7F3A-09BC");
  });
});

it("doesn't ask people to sign in for a broken invite link", async () => {
  const page = await InviteRoute({ params: Promise.resolve({ code: "nope" }) });
  expect(page.props).not.toHaveProperty("code");
});

// Opens an invite link, presses "Sign in with Google" and says where that ends.
async function signInFrom(inviteLink: string): Promise<string> {
  const code = inviteLink.split("/").at(-1)!;
  const signIn = await InviteRoute({ params: Promise.resolve({ code }) }).catch(redirectTarget);
  expect(signIn).toBe("/signin?next=%2Fjoin%2F7F3A-09BC");

  const { signInHref, invited } = await open(SignInRoute, String(signIn));
  expect(invited).toBe(true);
  return throughGoogle(startSignIn, finishSignIn, signInHref);
}

type Page = (props: { searchParams: Promise<Record<string, string>> }) => Promise<ReactElement>;

// What a page hands to its component: the links and buttons someone can press.
async function open(page: Page, address: string) {
  const { searchParams } = new URL(address, SITE);
  const element = await page({ searchParams: Promise.resolve(Object.fromEntries(searchParams)) });
  return element.props as Record<string, string> & { invited: boolean };
}

type Route = (request: NextRequest) => Promise<NextResponse>;

// Google sends people back with the same "state" it was given; the browser
// brings the cookie from the first request.
async function throughGoogle(start: Route, finish: Route, href: string): Promise<string> {
  const started = await start(new NextRequest(SITE + href));
  const state = new URL(started.headers.get("location")!).searchParams.get("state");
  const cookie = started.cookies.getAll().map(({ name, value }) => `${name}=${value}`).join("; ");

  const finished = await finish(
    new NextRequest(`${SITE}${finish === finishDrive ? "/api/google" : "/auth"}/callback?code=abc&state=${state}`, {
      headers: { cookie },
    }),
  );
  return pathOf(finished);
}

function pathOf(response: NextResponse): string {
  const { pathname, search } = new URL(response.headers.get("location")!);
  return pathname + search;
}

function redirectTarget(error: unknown): string {
  if (error instanceof Redirected) return error.to;
  throw error;
}
