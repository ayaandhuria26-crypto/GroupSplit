import type { FlagView, PersonDetails, ReportPerson, ReportView } from "@/middle/report/types";
import { Avatar } from "@/frontend/shared/Avatar";
import { personClass } from "@/frontend/shared/people";
import { sectionHeading } from "@/frontend/shared/styles";
import { deductionText, differentForStudentsText, evenShareText, readerOf, standingText } from "./sentences";
import { EXPLANATIONS, SignalTable, type Fair } from "./SignalTable";
import { WordsPerDay } from "./WordsPerDay";

// How each share came about. A student only gets their own part of this, and
// the teacher everybody's.
export function Numbers({ view, isOpen }: { view: ReportView; isOpen: boolean }) {
  return readerOf(view) === "teacher" ? <EveryonesNumbers view={view} /> : <OwnNumbers view={view} isOpen={isOpen} />;
}

function OwnNumbers({ view, isOpen }: { view: ReportView; isOpen: boolean }) {
  const [own] = view.details;
  const person = view.people[own.index];

  return (
    <section aria-labelledby="numbers-heading">
      <h2 id="numbers-heading" className={`${sectionHeading} scroll-mt-6`}>
        Your numbers
      </h2>
      <p className="mt-2 text-muted">Only you and your teacher can see this part.</p>
      <div className={`mt-6 grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start print:block print:[&>*+*]:mt-8 ${personClass(person.index)}`}>
        <div>
          <Standing isOwn own={own} person={person} view={view} isOpen={isOpen} />
          <p className="mb-6">
            Five things make up your share. &ldquo;Your part&rdquo; is how much of the whole group&rsquo;s work was yours,
            &ldquo;Counts&rdquo; is how much that matters, and &ldquo;Adds&rdquo; is what it brings to your share.{" "}
            <EvenLine view={view} /> When one of the five has nothing to go on, the others count more.
          </p>
          <SignalTable signals={own.signals} share={person.share ?? 0} fair={fairOf(view)} isOwn />
        </div>
        <div className="grid grid-cols-1 gap-10 print:block print:[&>*+*]:mt-8">
          {view.files.length > 0 && <WordsPerDay days={own.days} firstDay={view.firstDay} lastDay={view.lastDay} />}
          <div>
            <h3 className="text-lg font-bold">Things worth a look</h3>
            {own.flags.length > 0 && <p className="mt-1 text-muted">{FLAGS_EXPLANATION}</p>}
            <Flags flags={own.flags} />
          </div>
        </div>
      </div>
    </section>
  );
}

const FLAGS_EXPLANATION = "These don’t change any number, and there may be a good reason for them.";

// Two people next to each other, so their numbers can be compared. What the
// numbers mean is only said once.
function EveryonesNumbers({ view }: { view: ReportView }) {
  const { people, details } = view;
  const explanations = [
    ...details[0].signals.map(({ name, label, weight, note }) => ({
      title: label,
      text: note ? `Not counted. ${note} It would count ${weight}%.` : EXPLANATIONS[name],
    })),
    { title: "Things worth a look", text: FLAGS_EXPLANATION },
  ];

  return (
    <section aria-labelledby="numbers-heading">
      <h2 id="numbers-heading" className={`${sectionHeading} scroll-mt-6`}>
        How each share was worked out
      </h2>
      <p className="mt-2 text-muted">Only you can see this part. Your students see their own numbers, and nobody else&rsquo;s.</p>
      <div className="mt-4 grid max-w-3xl gap-3">
        <p>
          Five things make up a share. &ldquo;Part&rdquo; is how much of the whole group&rsquo;s work was that
          person&rsquo;s, &ldquo;Counts&rdquo; is how much that matters, and &ldquo;Adds&rdquo; is what it brings to their
          share. <EvenLine view={view} /> When one of the five has nothing to go on, the others count more.
        </p>
        <p className="empty:hidden">{differentForStudentsText(view)}</p>
      </div>
      <dl className="mt-6 grid gap-x-12 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-x-8">
        {explanations.map(({ title, text }) => (
          <div key={title} className="break-inside-avoid">
            <dt className="font-semibold">{title}</dt>
            <dd className="text-muted">{text}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-10 grid grid-cols-1 gap-x-12 gap-y-12 lg:grid-cols-2 print:mt-6 print:grid-cols-2 print:gap-x-8 print:gap-y-8">
        {details.map((own) => {
          const person = people[own.index];
          return (
            <article
              key={own.id}
              aria-labelledby={`numbers-${own.id}`}
              className={`break-inside-avoid border-t-4 border-foreground pt-5 ${personClass(person.index)}`}
            >
              <h3 id={`numbers-${own.id}`} className="mb-3 flex items-center gap-3 text-xl font-bold">
                <Avatar name={person.name} color={personClass(person.index)} />
                <span className="min-w-0 break-words">{person.name}</span>
              </h3>
              <Standing isOwn={false} own={own} person={person} view={view} isOpen={false} />
              <SignalTable signals={own.signals} share={person.share ?? 0} fair={fairOf(view)} isOwn={false} />
              <h4 className="mt-6 font-bold">Things worth a look</h4>
              <Flags flags={own.flags} />
            </article>
          );
        })}
      </div>
    </section>
  );
}

function fairOf({ people, fairShare, fairRange }: ReportView): Fair {
  return people.length > 1 ? { share: fairShare, range: fairRange } : null;
}

function EvenLine({ view }: { view: ReportView }) {
  return view.people.length > 1 && <>The line on each bar is an even part, {evenShareText(view)}.</>;
}

// Where the share is, and what could be taken off for it.
function Standing({
  isOwn,
  own: { standing, deduction },
  person: { share },
  view,
  isOpen,
}: {
  isOwn: boolean;
  own: PersonDetails;
  person: ReportPerson;
  view: ReportView;
  isOpen: boolean;
}) {
  if (share === null || standing === null || view.people.length < 2) return null;
  return (
    <div className="mb-5">
      <p className="text-lg font-bold text-balance break-words">{standingText(isOwn, share, standing, view.fairRange)}</p>
      {deduction !== null && <p className="mt-1">{deductionText(deduction, readerOf(view), isOpen)}</p>}
    </div>
  );
}

function Flags({ flags }: { flags: FlagView[] }) {
  if (flags.length === 0) return <p className="mt-1 text-muted">Nothing stands out.</p>;
  return (
    <ul className="mt-3 grid grid-cols-1 gap-3">
      {flags.map(({ type, title, text }) => (
        <li key={type}>
          <p className="font-semibold">{title}</p>
          <p className="break-words">{text}</p>
        </li>
      ))}
    </ul>
  );
}
