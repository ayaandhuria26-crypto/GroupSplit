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
          <Effect title="Projects you started with others">
            Your group keeps working in them, but nobody can change their details, remove people or delete them any more.
            If one should go for everyone, delete it in its settings first.
          </Effect>
          <Effect title="Saved copies and the record of edits">
            They hold the whole group&rsquo;s work. Your edits stay in the record without your name or email. If you edit a
            linked file again later, Google tells GroupSplit which email did it.
          </Effect>
          <Effect title="Feedback you sent">Without your name.</Effect>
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
