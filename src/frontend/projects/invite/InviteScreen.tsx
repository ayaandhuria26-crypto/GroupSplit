import Link from "next/link";
import type { ReactNode } from "react";
import type { ProjectHome } from "@/middle/projects/types";
import { ArrowLeftIcon } from "@/frontend/shared/icons";
import { QrCode } from "./QrCode";

// A page to put on the classroom screen. It looks the same in dark mode, since
// a projector needs dark letters on a light page.
export function InviteScreen({ project }: { project: Pick<ProjectHome, "id" | "name" | "inviteCode" | "inviteLink"> }) {
  const { host, hostname } = new URL(project.inviteLink);
  const onlyOnThisComputer = hostname === "localhost" || hostname === "127.0.0.1";

  return (
    <div className="flex min-h-dvh flex-col bg-brand px-4 pb-4 text-ink [--ring:var(--color-ink)] sm:px-8 sm:pb-8">
      <header className="flex min-h-16 items-center">
        <Link
          href={`/projects/${project.id}`}
          transitionTypes={["back"]}
          className="inline-flex min-h-11 items-center gap-2 rounded-md font-semibold hover:underline"
        >
          <ArrowLeftIcon />
          Back to the project
        </Link>
      </header>

      <main className="grid flex-1 content-center gap-8 rounded-2xl bg-white p-5 sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center lg:gap-12">
        <QrCode
          text={project.inviteLink}
          label="QR code that opens the invite link"
          className="mx-auto w-full max-w-md lg:w-[min(44vw,100dvh-10rem)] lg:max-w-none"
        />

        <div className="@container min-w-0">
          <h1 className="display line-clamp-3 text-[clamp(1.75rem,3.4vw,4rem)] break-words">Join {project.name}</h1>
          {/* Sized to fill the column, however wide the screen is. */}
          <p className="display mt-[0.35em] text-[14cqw] whitespace-nowrap">
            <span className="sr-only">Invite code </span>
            {project.inviteCode}
          </p>
          <ol className="mt-6 grid list-decimal gap-[0.6em] pl-[1.4em] text-[clamp(1.125rem,1.9vw,2.25rem)] leading-snug marker:font-bold lg:mt-[4cqw]">
            <Step>
              Scan the square with your phone&rsquo;s camera. No camera? Open{" "}
              <strong className="break-words">{host}/join</strong> and type the code.
            </Step>
            <Step>Sign in with Google.</Step>
            <Step>
              Press <strong>Join this project</strong>.
            </Step>
          </ol>
          {onlyOnThisComputer && (
            <p className="mt-6 text-sm">
              This copy of GroupSplit runs on this computer only, so other phones and laptops can&rsquo;t open the link yet.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

function Step({ children }: { children: ReactNode }) {
  return <li className="pl-[0.2em]">{children}</li>;
}
