import type { AttentionItem } from "@/middle/projects/overview/attention";
import { ArrowRightIcon } from "@/frontend/shared/icons";
import { sectionHeading } from "@/frontend/shared/styles";
import { LinkRow } from "./LinkRow";

export function Attention({ items, className }: { items: AttentionItem[]; className: string }) {
  return (
    <section aria-labelledby="attention-heading" className={`rounded-xl p-5 sm:p-6 ${className}`}>
      <h2 id="attention-heading" className={sectionHeading}>
        Needs attention
      </h2>
      <ul className="mt-3 divide-y divide-foreground/15">
        {items.map((item) => (
          <LinkRow
            key={`${item.title} ${item.detail}`}
            href={item.href}
            title={item.title}
            detail={item.detail}
            end={<ArrowRightIcon />}
          />
        ))}
      </ul>
    </section>
  );
}
