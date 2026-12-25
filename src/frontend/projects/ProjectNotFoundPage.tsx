import Link from "next/link";
import { NavLinks } from "@/frontend/shared/NavLinks";
import { PageTitle } from "@/frontend/shared/PageTitle";
import { ShellFrame } from "@/frontend/shared/ShellFrame";
import { primaryButton, secondaryButton, textLink } from "@/frontend/shared/styles";

// Next.js gets this page ready with every link to a project, just in case. So it
// has no account menu, which would look up the visitor's name each time.
export function ProjectNotFoundPage() {
  return (
    <ShellFrame narrow nav={<NavLinks />} band={<PageTitle title="Project not found" />}>
      <p className="text-lg text-muted">
        It may have been deleted, or you&rsquo;re not in it yet. If you have more than one Google account, check on{" "}
        <Link href="/settings" className={`${textLink} text-foreground`}>
          your account page
        </Link>{" "}
        that you&rsquo;re signed in with the right one.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/projects" className={primaryButton}>
          Back to your projects
        </Link>
        <Link href="/join" className={secondaryButton}>
          Enter an invite code
        </Link>
      </div>
    </ShellFrame>
  );
}
