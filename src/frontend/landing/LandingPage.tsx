import Link from "next/link";
import { GoogleMark } from "@/frontend/auth/GoogleMark";
import { SiteFooter } from "@/frontend/info/SiteFooter";
import { GoogleDocsIcon, GoogleSlidesIcon } from "@/frontend/shared/brandIcons";
import { Logo } from "@/frontend/shared/Logo";
import { primaryButton } from "@/frontend/shared/styles";
import { CountingRules } from "./CountingRules";
import { CreditDemo } from "./CreditDemo";
import { SampleReport } from "./SampleReport";
import "./landing.css";

const container = "mx-auto max-w-6xl px-4 sm:px-8";

export function LandingPage() {
  return (
    <>
      <header className="bg-band text-band-foreground">
        <div className={`${container} flex items-center justify-between py-4`}>
          <div>
            <Logo />
            <p className="-mt-1 pl-10 text-xs font-medium text-band-muted">Research prototype</p>
          </div>
          <Link href="/signin" className="flex min-h-11 items-center rounded-md px-2 font-semibold hover:underline">
            Sign in
          </Link>
        </div>
      </header>

      <main>
        <Opening />
        <TryIt />
        <div className={`${container} py-20 sm:py-28`}>
          <CountingRules />
        </div>
        <Limits />
        <Status />
        <Closing />
      </main>

      <SiteFooter />
    </>
  );
}

function Opening() {
  return (
    <section className="bg-band text-band-foreground">
      <div className={`${container} pt-4 lg:pt-6`}>
        {/* As wide as the page: the first line just fits at every screen size. */}
        <h1 className="display text-[min(10.4vw,7.75rem)] leading-[0.93]">
          Group projects,
          <br /> with receipts.
        </h1>
        <div className="grid grid-cols-1 gap-10 pt-6 lg:grid-cols-[5fr_7fr] lg:gap-14 lg:pt-10">
          <div>
            <p className="mb-6 max-w-lg text-lg text-pretty text-band-muted sm:text-xl">
              GroupSplit follows the Google Docs and Slides your group already writes in, and keeps a record of who
              wrote what. Tasks and deadlines live right next to it.
            </p>
            <SignInButton />
            <p className="mt-3 text-sm text-band-muted">It only opens the files your group picks.</p>
          </div>
          <div className="-mb-24">
            <SampleReport />
          </div>
        </div>
      </div>
    </section>
  );
}

function TryIt() {
  return (
    <section aria-labelledby="try-heading" className="bg-ink pt-40 pb-20 text-white sm:pb-28">
      <div className={container}>
        <h2 id="try-heading" className="display text-5xl sm:text-7xl">
          Try to take the credit.
        </h2>
        <div className="mt-8 sm:mt-10">
          <CreditDemo />
        </div>
        <div className="mt-6 grid gap-4 text-white/75 md:grid-cols-[2fr_1fr] md:gap-14">
          <p>
            This is a small version of the real rule. A sentence stays with its writer while it&rsquo;s still at least
            80% the same, and editing counts half as much as writing. Both numbers are starting points for the research
            to test.
          </p>
          <p>It runs on your device. Nothing you type is sent anywhere.</p>
        </div>
      </div>
    </section>
  );
}

function Limits() {
  return (
    <div className="bg-surface">
      <div className={`${container} grid gap-16 py-20 sm:py-28 md:grid-cols-2`}>
        <section aria-labelledby="blind-spots-heading">
          <h2 id="blind-spots-heading" className="display text-4xl">
            What it can&rsquo;t see
          </h2>
          <p className="mt-6 text-lg sm:text-xl">
            Not all work is typing. GroupSplit only knows the words in the files your group links.
          </p>
          <p className="mt-4 text-lg sm:text-xl">
            Ideas said out loud, research in a notebook, a poster made by hand: put those on the task board, so
            they&rsquo;re on the record too.
          </p>
        </section>
        <section aria-labelledby="private-heading">
          <h2 id="private-heading" className="display text-4xl">
            What it won&rsquo;t look at
          </h2>
          <ul className="mt-6 grid gap-4 text-lg sm:text-xl">
            <li>The rest of your Drive. It only opens files your group picks.</li>
            <li>Your phone number or where you are. It never asks.</li>
            <li>Your writing, for anything else. No ads, nothing sold, and no AI reads it.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}

function Status() {
  return (
    <section aria-labelledby="status-heading" className={`${container} py-20 sm:py-28`}>
      <h2 id="status-heading" className="display text-4xl sm:text-6xl">
        Where it&rsquo;s at
      </h2>
      <div className="mt-10 grid gap-12 text-lg lg:grid-cols-3">
        <div>
          <h3 className="display text-2xl">Works today</h3>
          <ul className="mt-4 grid gap-4">
            <li>A task board where the whole group agrees on who does how much</li>
            <li>
              Google Docs and Slides, linked and saved as you write
              <span className="ml-2 inline-flex gap-1 align-middle">
                <GoogleDocsIcon className="h-6" />
                <GoogleSlidesIcon className="h-6" />
              </span>
            </li>
            <li>
              A report of who did what, like the essay at the top. Anyone in the group can say if it looks wrong
            </li>
            <li>Turning in the finished project with one link for your teacher</li>
            <li>Invite links and codes, so nobody has to share a phone number</li>
          </ul>
        </div>
        <div>
          <h3 className="display text-2xl">Being built</h3>
          <ul className="mt-4 grid gap-4 text-muted">
            <li>Group chat and check-ins</li>
            <li>A page where teachers see all their groups</li>
          </ul>
        </div>
        <div>
          <h3 className="display text-2xl">Then the experiment</h3>
          <p className="mt-4 text-muted">
            GroupSplit will run on group projects where the real split is already known, to see how close it gets.
          </p>
        </div>
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section aria-labelledby="start-heading" className="closing-band bg-band text-band-foreground">
      <div className={`${container} py-20 sm:py-28`}>
        <h2 id="start-heading" className="display mb-10 max-w-4xl text-5xl sm:text-7xl">
          Use it for your next group project.
        </h2>
        <SignInButton />
        <p className="mt-3 max-w-md text-band-muted">
          It&rsquo;s a research prototype, so for now it&rsquo;s only open to test accounts and volunteers.
        </p>
      </div>
    </section>
  );
}

function SignInButton() {
  return (
    <Link href="/signin" className={`${primaryButton} min-h-14 px-6 text-lg`}>
      <GoogleMark />
      Sign in with Google
    </Link>
  );
}
