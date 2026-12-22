import Link from "next/link";
import { primaryButton } from "@/frontend/auth/AuthShell";
import { GoogleMark } from "@/frontend/auth/GoogleMark";

const VALUE_POINTS = [
  {
    title: "Proof of who did what",
    body: "A contribution report built from the work itself: who wrote what, which tasks got done, and how the group rated each other.",
  },
  {
    title: "Nobody can say \u201cI didn\u2019t know\u201d",
    body: "Tasks, check-ins and reminders in one place, without sharing phone numbers.",
  },
  {
    title: "Submit inside the app",
    body: "Freeze the final files and hand your teacher one read-only link with the report.",
  },
];

export function LandingPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 py-10 sm:px-8 sm:py-16">
      <header className="flex items-center justify-between gap-4">
        <span className="text-lg font-semibold tracking-tight">GroupSplit</span>
        <span className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted">
          Research prototype
        </span>
      </header>

      <section className="mt-16 max-w-2xl sm:mt-24" aria-labelledby="hero-heading">
        <h1 id="hero-heading" className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
          Group projects where everyone&rsquo;s work counts.
        </h1>
        <p className="mt-5 text-lg text-muted">
          GroupSplit shows who did what in a group project, using evidence from the docs and slides your group
          already works in, plus everything you need to plan, talk and submit together.
        </p>

        <div className="mt-8">
          <Link href="/signin" className={primaryButton}>
            <GoogleMark />
            Sign in with Google
          </Link>
        </div>
      </section>

      <section className="mt-16 grid gap-4 sm:mt-24 sm:grid-cols-3" aria-label="What GroupSplit does">
        {VALUE_POINTS.map((point) => (
          <article key={point.title} className="rounded-xl border border-border bg-surface p-5">
            <h2 className="font-semibold">{point.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{point.body}</p>
          </article>
        ))}
      </section>

      <footer className="mt-auto pt-16 text-sm text-muted">
        GroupSplit only reads the files your group chooses to connect.
      </footer>
    </main>
  );
}
