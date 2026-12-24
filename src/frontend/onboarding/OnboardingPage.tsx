import Link from "next/link";
import type { ReactNode } from "react";
import { AuthShell } from "@/frontend/auth/AuthShell";
import { GoogleLink } from "@/frontend/auth/GoogleLink";
import { GoogleDriveIcon } from "@/frontend/shared/brandIcons";
import { CheckIcon } from "@/frontend/shared/icons";
import { secondaryButton, textLink } from "@/frontend/shared/styles";

const POINTS = [
  "GroupSplit can only open files you pick yourself or ask it to make.",
  "It can’t see, search or list anything else in your Drive.",
  "It saves copies of linked files as you work, so everyone’s part is on record.",
  "You can disconnect at any time from the Connectors page.",
];

export function OnboardingPage({
  connectHref,
  skipAction,
  invited = false,
}: {
  connectHref: string;
  skipAction: string;
  // They opened an invite link and will go back to it afterwards.
  invited?: boolean;
}) {
  return (
    <AuthShell>
      <GoogleDriveIcon className="h-14 w-14" />
      <h1 className="display mt-6 text-4xl sm:text-5xl">Connect Google Drive</h1>
      <p className="mt-4 text-lg text-muted">
        This lets GroupSplit read the docs and slides your group links to a project, so it can show who wrote what.
        {invited && " Your invite comes right after this."}
      </p>

      <ul className="mt-8 grid gap-3">
        {POINTS.map((point) => (
          <li key={point} className="flex gap-3">
            <CheckIcon className="mt-0.5 h-5 w-5 text-good" />
            {point}
          </li>
        ))}
      </ul>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <GoogleLink href={connectHref}>Connect Google Drive</GoogleLink>
        <form action={skipAction} method="post">
          <button type="submit" className={`${secondaryButton} w-full sm:w-auto`}>
            Skip for now
          </button>
        </form>
      </div>

      <p className="mt-4 text-muted">Only the person who links a file needs this. You can also connect later.</p>

      <section className="mt-10 border-t border-border pt-6" aria-labelledby="google-heading">
        <h2 id="google-heading" className="text-lg font-bold">
          What Google will show you
        </h2>
        <dl className="mt-4 grid gap-5">
          <Screen title="“Google hasn’t verified this app”">
            That&rsquo;s expected. GroupSplit is a student research project that is still being tested. Press{" "}
            <strong>Continue</strong>.
          </Screen>
          <Screen title="What GroupSplit wants to do">
            It should only name the files you use with this app, never your whole Drive. Press <strong>Continue</strong>{" "}
            again.
          </Screen>
          <Screen title="“Access blocked”">
            You did nothing wrong. Your account isn&rsquo;t on our list of testers yet, or your school blocks new apps. Come
            back here and press <strong>Skip for now</strong>. You can still join your group and do tasks.{" "}
            <Link href="/help#unverified" className={textLink}>
              How to get access
            </Link>
          </Screen>
        </dl>
      </section>
    </AuthShell>
  );
}

function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-semibold">{title}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}
