import { AuthShell, primaryButton, secondaryButton } from "@/frontend/auth/AuthShell";
import { GoogleMark } from "@/frontend/auth/GoogleMark";

const POINTS = [
  "GroupSplit can only open the files you pick yourself, one at a time.",
  "It can't see, search or list anything else in your Drive.",
  "It saves copies of the picked files as you work, so everyone's part is on record.",
  "You can disconnect at any time from the Connectors page.",
];

export function OnboardingPage({ connectHref, skipAction }: { connectHref: string; skipAction: string }) {
  return (
    <AuthShell wide>
      <p className="text-sm font-medium text-muted">One more step</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">Connect Google Drive</h1>
      <p className="mt-3 text-muted">
        This lets GroupSplit read the docs and slides your group links to a project, so it can show who wrote what.
      </p>

      <ul className="mt-6 space-y-3 rounded-xl border border-border bg-surface p-5 text-sm leading-relaxed">
        {POINTS.map((point) => (
          <li key={point} className="flex gap-3">
            <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            {point}
          </li>
        ))}
      </ul>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <a href={connectHref} className={primaryButton}>
          <GoogleMark />
          Connect Google Drive
        </a>
        <form action={skipAction} method="post">
          <button type="submit" className={`${secondaryButton} w-full sm:w-auto`}>
            Skip for now
          </button>
        </form>
      </div>

      <p className="mt-4 text-sm text-muted">
        Google will show a warning that the app is unverified. That&rsquo;s expected while GroupSplit is a research prototype.
      </p>
    </AuthShell>
  );
}
