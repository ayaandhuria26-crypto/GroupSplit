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

        <div className="mt-8 flex flex-col items-start gap-2">
          <button
            type="button"
            disabled
            aria-describedby="sign-in-note"
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-3 font-medium text-accent-foreground opacity-60 disabled:cursor-not-allowed"
          >
            <GoogleMark />
            Sign in with Google
          </button>
          <p id="sign-in-note" className="text-sm text-muted">
            Sign-in is coming soon.
          </p>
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

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 rounded-full bg-white p-0.5">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}
