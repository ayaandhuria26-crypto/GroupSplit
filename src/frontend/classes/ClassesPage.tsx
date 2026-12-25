import Link from "next/link";
import type { ClassesPageData } from "@/middle/classes/load";
import { classPath } from "@/middle/classes/address";
import { AppShell, PageTitle } from "@/frontend/shared/AppShell";
import { sectionHeading } from "@/frontend/shared/styles";
import { NewClassForm } from "./NewClassForm";

export function ClassesPage({ data: { classes, isDemo } }: { data: ClassesPageData }) {
  const isNew = classes.length === 0;

  return (
    <AppShell
      band={
        <PageTitle
          title={isNew ? "For teachers" : "Your classes"}
          lead={
            isNew
              ? "Make a class, and see every group’s report in one place."
              : "Every group that typed in one of your class codes."
          }
        />
      }
    >
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        {isNew ? (
          <ol className="grid max-w-xl gap-5 text-lg">
            <Step number={1}>Make a class. You get a code for it.</Step>
            <Step number={2}>
              Give your students the code. The person who started a project types it in under Settings.
            </Step>
            <Step number={3}>
              Open the group here to see who did what, while they work and after they turn it in. Whether it changes a
              grade is always up to you.
            </Step>
          </ol>
        ) : (
          <ul className="divide-y-2 divide-border border-y-2 border-border">
            {classes.map(({ id, name, projectCount }) => (
              <li key={id}>
                <Link
                  href={classPath(id)}
                  transitionTypes={["forward"]}
                  className="flex min-h-20 items-center justify-between gap-4 py-4 hover:bg-surface"
                >
                  <span className="display min-w-0 text-2xl break-words">{name}</span>
                  <span className="shrink-0 text-muted">
                    {projectCount} {projectCount === 1 ? "group" : "groups"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <section aria-labelledby="new-class-heading" className="rounded-xl bg-surface p-5">
          <h2 id="new-class-heading" className={sectionHeading}>
            New class
          </h2>
          {isDemo ? (
            <p className="mt-2 text-muted">You can&rsquo;t make one in the demo. Sign in with Google to make your own class.</p>
          ) : (
            <NewClassForm />
          )}
        </section>
      </div>
    </AppShell>
  );
}

function Step({ number, children }: { number: number; children: string }) {
  return (
    <li className="flex gap-4">
      <span aria-hidden="true" className="display flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand text-xl text-ink">
        {number}
      </span>
      <span className="pt-1.5">{children}</span>
    </li>
  );
}
