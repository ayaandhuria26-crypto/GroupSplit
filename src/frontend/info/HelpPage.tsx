import Link from "next/link";
import { primaryButton } from "@/frontend/shared/styles";
import { HelpFilter } from "./HelpFilter";
import { HELP_TOPICS, type HelpQuestion } from "./helpTopics";
import { InfoSection } from "./InfoSection";
import { InfoShell } from "./InfoShell";
import { SectionNav } from "./SectionNav";

export function HelpPage({ signedIn }: { signedIn: boolean }) {
  return (
    <InfoShell
      title="Help"
      lead="What counts, what your group can see, and what to do when you&rsquo;re stuck."
      signedIn={signedIn}
    >
      <HelpFilter nav={<SectionNav sections={HELP_TOPICS} />}>
        {HELP_TOPICS.map((topic) => (
          <InfoSection key={topic.id} id={topic.id} title={topic.title}>
            {topic.intro && <p className="mt-4 text-muted">{topic.intro}</p>}
            {topic.questions.map((question) => (
              <Question key={question.id} question={question} />
            ))}
          </InfoSection>
        ))}
      </HelpFilter>

      <section aria-labelledby="stuck-heading" className="rounded-xl bg-highlight p-6 sm:p-10">
        <h2 id="stuck-heading" className="display text-3xl sm:text-4xl">
          Still stuck?
        </h2>
        <p className="mt-3 max-w-xl text-lg">
          Tell us what happened and which page you were on. You need to be signed in to send it.
        </p>
        <Link href="/feedback" className={`${primaryButton} mt-6`}>
          Send us a message
        </Link>
      </section>
    </InfoShell>
  );
}

// The title links to itself, so the address in the browser can be sent to a teammate.
function Question({ question: { id, title, words, answer } }: { question: HelpQuestion }) {
  return (
    <div id={id} data-question={words} className="info-question group mt-10 scroll-mt-8">
      <h3 className="text-xl leading-snug font-bold">
        <a href={`#${id}`} className="rounded-sm group-target:bg-highlight hover:underline">
          {title}
        </a>
      </h3>
      <div className="mt-2 grid grid-cols-1 gap-3">{answer}</div>
    </div>
  );
}
