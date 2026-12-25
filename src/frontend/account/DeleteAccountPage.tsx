import type { ReactNode } from "react";
import { AppShell, PageTitle } from "@/frontend/shared/AppShell";
import { sectionHeading } from "@/frontend/shared/styles";
import { DeleteAccountForm } from "./DeleteAccountForm";
import { DownloadDataForm } from "./DownloadDataForm";

export function DeleteAccountPage({ soloProjectNames }: { soloProjectNames: string[] }) {
  return (
    <AppShell
      band={
        <PageTitle
          title="Delete your account"
          lead="Nothing happens until you confirm at the bottom of this page."
          back={{ href: "/settings", label: "Your account" }}
        />
      }
    >
      <div className="grid max-w-4xl grid-cols-1 gap-12 md:grid-cols-2">
        <Effects id="goes" title="What goes">
          <Effect title="Your name, email and sign-in">You&rsquo;re signed out everywhere.</Effect>
          <Effect title="GroupSplit&rsquo;s access to your Google Drive">
            The files stay in your Drive. The ones you linked stop being tracked until a teammate links them again.
          </Effect>
          <Effect title="What you added yourself">
            The points you gave your teammates, the photos and files you added, your check-ins, days off and reminders, who
            you worked together with, when you were free to meet, and your classes. Your group and your teacher can&rsquo;t
            open them anymore either.
          </Effect>
          {soloProjectNames.length > 0 && (
            <Effect title="Projects only you are in">
              With their tasks and saved copies:
              <ul className="mt-1 list-disc pl-5 text-foreground">
                {soloProjectNames.map((name, index) => (
                  <li key={index} className="break-words">
                    {name}
                  </li>
                ))}
              </ul>
            </Effect>
          )}
        </Effects>

        <Effects id="stays" title="What stays">
          <Effect title="Tasks you finished">
            Still marked done in your group&rsquo;s projects, but without your name. Your unfinished tasks go back to the
            group.
          </Effect>
          <Effect title="Projects with other people in them">
            They go on without you. If you started one, nobody can change its details, remove people or delete it anymore, so
            if it should go for everyone, delete it in its settings first. A project in a teacher&rsquo;s class always stays.
          </Effect>
          <Effect title="Saved copies and the record of edits">
            They hold the whole group&rsquo;s work. Your edits stay in the record without your name or email. A name you
            typed in a file, like on a title page, is still in the copies. If you edit a linked file again later, Google
            tells GroupSplit which email did it.
          </Effect>
          <Effect title="What you wrote in the chat and about a report">
            Your group can still read it, but without your name.
          </Effect>
          <Effect title="Reports you&rsquo;re in">They keep your share and your words, but without your name.</Effect>
          <Effect title="Feedback you sent">We still have it, but without your name.</Effect>
        </Effects>
      </div>

      <div className="mt-12 max-w-2xl">
        <h2 className={sectionHeading}>Want a copy first?</h2>
        <div className="mt-4">
          <DownloadDataForm />
        </div>
      </div>

      <section aria-labelledby="confirm-heading" className="mt-12 max-w-2xl rounded-xl bg-surface p-5 sm:p-6">
        <h2 id="confirm-heading" className={sectionHeading}>
          This can&rsquo;t be undone
        </h2>
        <p className="mt-2 mb-6">If you sign in again later, you start with a new, empty account.</p>
        <DeleteAccountForm />
      </section>
    </AppShell>
  );
}

function Effects({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className={sectionHeading}>
        {title}
      </h2>
      <ul className="mt-4 grid grid-cols-1 gap-5">{children}</ul>
    </section>
  );
}

function Effect({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <li>
      <p className="font-bold">{title}</p>
      <div className="mt-0.5 text-muted">{children}</div>
    </li>
  );
}
