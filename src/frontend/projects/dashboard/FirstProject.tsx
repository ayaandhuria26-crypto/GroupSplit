import Link from "next/link";
import type { ReactNode } from "react";
import { DemoButton } from "@/frontend/auth/DemoButton";
import { Notice } from "@/frontend/shared/Notice";
import { primaryButton, smallButton } from "@/frontend/shared/styles";
import { JoinCodeForm } from "../JoinForms";

// The dashboard before there is a project: two empty folders to fill.
export function FirstProject({ isDemo }: { isDemo: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {isDemo && (
        <div className="md:col-span-2">
          <Notice tone="info">
            <p className="mb-3">The demo project isn&rsquo;t here anymore. You can get a new one.</p>
            <DemoButton className={smallButton}>Start the demo again</DemoButton>
          </Notice>
        </div>
      )}
      <EmptyFolder title="Start a project" text="One person does this, then sends everyone else the invite link.">
        <Link href="/projects/new" transitionTypes={["forward"]} className={primaryButton}>
          Start a project
        </Link>
      </EmptyFolder>
      <EmptyFolder title="Join your group" text="Someone already started it? Open their link, or type the code here.">
        <JoinCodeForm />
      </EmptyFolder>
    </div>
  );
}

function EmptyFolder({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="flex flex-col">
      <span aria-hidden="true" className="-mb-0.5 h-8 w-32 rounded-t-xl border-2 border-b-0 border-dashed border-input" />
      <div className="flex-1 rounded-xl rounded-tl-none border-2 border-dashed border-input p-6 sm:p-8">
        <h2 className="display text-3xl">{title}</h2>
        <p className="mt-3 mb-7 max-w-md text-lg text-muted">{text}</p>
        {children}
      </div>
    </section>
  );
}
