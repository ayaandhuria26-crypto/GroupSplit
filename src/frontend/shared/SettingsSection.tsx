import type { ReactNode } from "react";
import { sectionHeading } from "./styles";

// One part of a settings page: its name on the left, the controls on the right.
export function SettingsSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="grid scroll-mt-8 grid-cols-1 gap-x-12 gap-y-5 border-t-2 border-border py-10 first:border-t-0 first:pt-0 lg:grid-cols-[15rem_minmax(0,36rem)]"
    >
      <h2 id={`${id}-heading`} className={sectionHeading}>
        {title}
      </h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
