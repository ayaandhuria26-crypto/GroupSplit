import Link from "next/link";
import { AppShell } from "@/frontend/shared/AppShell";
import { secondaryButton } from "@/frontend/shared/styles";
import { JoinCodeForm, JoinConfirmForm } from "./JoinForms";

export function JoinPage() {
  return (
    <AppShell>
      <h1 className="text-3xl font-bold tracking-tight">Join a project</h1>
      <p className="mt-2 text-muted">Enter the code a teammate sent you. Capital letters and the dash are optional.</p>
      <JoinCodeForm />
    </AppShell>
  );
}

// The project stays hidden until you join (privacy rules), so this screen only
// shows the code from the link.
export function JoinConfirmPage({ code }: { code: string }) {
  return (
    <AppShell>
      <h1 className="text-3xl font-bold tracking-tight">You&rsquo;ve been invited</h1>
      <p className="mt-2 text-muted">
        Join the group project with invite code{" "}
        <span className="font-mono font-semibold tracking-widest text-foreground">{code}</span>. Your group will see
        your name once you join.
      </p>
      <JoinConfirmForm code={code} />
    </AppShell>
  );
}

export function InvalidInvitePage() {
  return (
    <AppShell>
      <h1 className="text-3xl font-bold tracking-tight">That invite link doesn&rsquo;t look right</h1>
      <p className="mt-2 text-muted">
        Invite codes have 8 letters or numbers, like 7F3A-09BC. Ask your group to send the link again, or type the
        code yourself.
      </p>
      <div className="mt-8">
        <Link href="/join" className={secondaryButton}>
          Enter a code
        </Link>
      </div>
    </AppShell>
  );
}
