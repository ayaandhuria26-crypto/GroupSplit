import Link from "next/link";
import { AppShell, PageTitle } from "@/frontend/shared/AppShell";
import { primaryButton, textLink } from "@/frontend/shared/styles";
import { JoinCodeForm, JoinConfirmForm } from "./JoinForms";

const allProjects = { href: "/projects", label: "All projects" };

export function JoinPage() {
  return (
    <AppShell
      narrow
      band={
        <PageTitle
          title="Join a project"
          lead="Type the invite code a teammate sent you. Small letters are fine, and the dash is optional."
          back={allProjects}
        />
      }
    >
      <JoinCodeForm autoFocus />
      <p className="mt-10 text-muted">
        No code yet? Ask anyone who is already in the project. They&rsquo;ll find it on the project&rsquo;s overview page.
      </p>
    </AppShell>
  );
}

// The project stays hidden until you join (privacy rules), so this screen only
// shows the code from the link.
export function JoinConfirmPage({ code, viewerName }: { code: string; viewerName?: string }) {
  return (
    <AppShell
      narrow
      band={
        <PageTitle
          title="You&rsquo;re invited"
          lead={
            <>
              A teammate sent you invite code <span className="whitespace-nowrap">{code}</span>.
            </>
          }
          back={allProjects}
        />
      }
    >
      <p className="mb-6 text-lg">
        {viewerName && (
          <>
            You&rsquo;ll join as <strong className="break-words">{viewerName}</strong>.{" "}
          </>
        )}
        Your group will see your name, not your email. GroupSplit keeps a record of who wrote what in the files your group
        links.{" "}
        <Link href="/privacy#who-sees-what" className={textLink}>
          Who can see what
        </Link>
      </p>
      <JoinConfirmForm code={code} />
    </AppShell>
  );
}

export function InvalidInvitePage() {
  return (
    <AppShell narrow band={<PageTitle title="That invite link doesn&rsquo;t look right" back={allProjects} />}>
      <p className="text-lg text-muted">
        Part of it may be missing. Ask your group to send the link again, or type the code yourself. It has 8 letters and
        numbers, like <span className="whitespace-nowrap">7F3A-09BC</span>.
      </p>
      <Link href="/join" className={`${primaryButton} mt-8`}>
        Enter a code
      </Link>
    </AppShell>
  );
}
