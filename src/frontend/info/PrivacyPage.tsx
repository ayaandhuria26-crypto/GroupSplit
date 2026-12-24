import { InfoSection } from "./InfoSection";
import { InfoShell } from "./InfoShell";
import { readingPage, readingPageSide } from "./layout";
import { LAST_CHANGED, PRIVACY_SECTIONS, SHORT_VERSION } from "./privacySections";
import { SectionNav } from "./SectionNav";

export function PrivacyPage({ signedIn }: { signedIn: boolean }) {
  return (
    <InfoShell
      title="Privacy"
      lead={
        <>
          What GroupSplit saves, who can see it and how to delete it.
          <br />
          Last changed {LAST_CHANGED}.
        </>
      }
      signedIn={signedIn}
    >
      <ShortVersion />
      <div className={readingPage}>
        <div className={readingPageSide}>
          <SectionNav sections={PRIVACY_SECTIONS} />
        </div>
        <div>
          {PRIVACY_SECTIONS.map(({ id, title, body }) => (
            <InfoSection key={id} id={id} title={title}>
              <div className="mt-5 grid grid-cols-1 gap-5">{body}</div>
            </InfoSection>
          ))}
        </div>
      </div>
    </InfoShell>
  );
}

// The columns match the ones below it, so the text lines up down the page.
function ShortVersion() {
  return (
    <section
      aria-labelledby="short-heading"
      className="mb-14 rounded-xl bg-highlight p-6 sm:p-10 lg:mb-20 lg:grid lg:grid-cols-[12.5rem_minmax(0,1fr)] lg:gap-20"
    >
      <h2 id="short-heading" className="display text-3xl sm:text-4xl">
        The short version
      </h2>
      <ul className="mt-4 divide-y divide-foreground/15 lg:-mt-4">
        {SHORT_VERSION.map(({ fact, detail }) => (
          <li key={fact} className="py-4 last:pb-0">
            <p className="text-xl leading-snug font-bold">{fact}</p>
            <p className="mt-1 text-lg">{detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
