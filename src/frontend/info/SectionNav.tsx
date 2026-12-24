export type Section = { id: string; title: string };

export const SECTION_LIST_ID = "sections";

// Newer browsers also mark the section you are reading (:target-current). The
// build warns that it doesn't know that rule yet, but passes it on.
export function SectionNav({ sections }: { sections: readonly Section[] }) {
  return (
    <nav id={SECTION_LIST_ID} aria-label="On this page" className="scroll-mt-4 [scroll-target-group:auto]">
      <ul className="grid grid-cols-2 gap-2 lg:grid-cols-1 lg:gap-0.5">
        {sections.map(({ id, title }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              className="flex h-full min-h-11 items-center rounded-lg bg-surface px-3 py-2 leading-tight font-semibold hover:bg-highlight lg:bg-transparent lg:hover:bg-surface [&:target-current]:bg-highlight"
            >
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
