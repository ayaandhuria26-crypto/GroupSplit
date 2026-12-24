import type { ReactNode } from "react";

// What the text box can't show: the same rule over a whole project.
export function CountingRules() {
  return (
    <section aria-labelledby="counting-heading">
      <h2 id="counting-heading" className="display max-w-4xl text-4xl sm:text-6xl">
        Credit goes to whoever wrote the words.
      </h2>
      <div className="mt-12 grid gap-12 sm:mt-16">
        <Rule title="Move a paragraph" result="Cut and paste changes nothing. Sam wrote it, so it stays Sam&rsquo;s.">
          <span className="rule-leaves person-3 rounded-[3px] px-[0.18em] py-[0.12em] text-muted outline-2 outline-border outline-dashed">
            By noon you couldn&rsquo;t see your own hand.
          </span>{" "}
          <Arrow />{" "}
          <Arrives color="person-3">By noon you couldn&rsquo;t see your own hand.</Arrives>
        </Rule>
        <Rule title="Type at the same time" result="Leo and Sam both typed here in the same two minutes, so each gets half. It never guesses.">
          <span className="person-2 [--other-person:var(--person)]">
            <span className="rule-shared person-3 marked-half">
              <span className="pen">Schools closed, and dust piled up until the trains couldn&rsquo;t run.</span>
            </span>
          </span>
        </Rule>
        <Rule title="Delete a sentence" result="It stops counting. Put it back, and it&rsquo;s Maya&rsquo;s again.">
          <del className="rule-deleted person-1 text-muted">Families hung wet sheets over their windows.</del>{" "}
          <Arrow />{" "}
          <Arrives color="person-1">Families hung wet sheets over their windows.</Arrives>
        </Rule>
      </div>
    </section>
  );
}

function Rule({ title, result, children }: { title: string; result: string; children: ReactNode }) {
  return (
    <div className="grid gap-4 border-t-4 border-foreground pt-6 md:grid-cols-[1fr_1.6fr] md:gap-10">
      <div>
        <h3 className="display text-2xl">{title}</h3>
        <p className="mt-2 text-lg text-muted">{result}</p>
      </div>
      <p className="rule-example text-xl leading-loose sm:text-2xl sm:leading-loose">{children}</p>
    </div>
  );
}

function Arrow() {
  return (
    <span aria-hidden="true" className="rule-arrow text-muted">
      &rarr;
    </span>
  );
}

// The sentence in its new place. The pen brings the words with it.
function Arrives({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className={`rule-arrives marked ${color}`}>
      <span className="pen">{children}</span>
    </span>
  );
}
