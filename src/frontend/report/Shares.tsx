import type { ReportPerson, ReportView } from "@/middle/report/types";
import { Avatar } from "@/frontend/shared/Avatar";
import { initials, personClass } from "@/frontend/shared/people";
import { counted, fairShareText, hasShares, missingFrom, sourceText } from "./sentences";

// Everyone's share of the work, and what isn't in it.
export function Shares({ view, isOpen }: { view: ReportView; isOpen: boolean }) {
  const { people, files, sizes } = view;
  const fairShare = fairShareText(view);
  const missing = missingFrom(view);

  return (
    <section aria-labelledby="shares-heading">
      <h2 id="shares-heading" className="display text-3xl sm:text-4xl">
        {isOpen ? "Who did what so far" : "Who did what"}
      </h2>
      <p className="mt-2 max-w-3xl text-lg text-muted">{sourceText(view, isOpen)}</p>
      {hasShares(view) && <ShareBar people={people} />}

      <div className="mt-8 grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start print:block print:[&>*+*]:mt-8">
        <div>
          <ul className="divide-y divide-border">
            {people.map((person) => (
              <Person key={person.id} person={person} hasFiles={files.length > 0} />
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted empty:hidden">
            {files.length > 0 && (
              <>
                <strong>Edited</strong> words were written by someone else, and count half for the person who changed them.{" "}
                <strong>Together</strong> means that a teammate was typing at the same moment. Those words are split evenly,
                and they are part of the written ones.{" "}
              </>
            )}
            {sizes}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 print:block print:[&>*+*]:mt-8">
          {fairShare && (
            <section aria-labelledby="fair-heading">
              <h3 id="fair-heading" className="text-lg font-bold">
                A fair share
              </h3>
              <p className="mt-2">{fairShare}</p>
            </section>
          )}
          {missing.length > 0 && (
            <section aria-labelledby="missing-heading">
              <h3 id="missing-heading" className="text-lg font-bold">
                Not in these numbers
              </h3>
              <ul className="mt-2 grid gap-3">
                {missing.map(({ title, text }) => (
                  <li key={title}>
                    <p className="font-semibold">{title}</p>
                    <p className="text-muted">{text}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </section>
  );
}

// The list under it has every number, so nobody has to read the bar.
function ShareBar({ people }: { people: ReportPerson[] }) {
  return (
    <div aria-hidden="true" className="mt-6 flex h-24 gap-0.5 sm:h-32">
      {people.map(
        ({ id, name, shortName, index, share }) =>
          share !== null &&
          share > 0 && (
            <div
              key={id}
              style={{ flexGrow: share }}
              className={`split-view @container min-w-1.5 basis-0 overflow-hidden rounded bg-(--person) text-ink ${personClass(index)}`}
            >
              {/* Only what fits: the name when there is room, and initials when there isn't. */}
              <p className="hidden h-full flex-col justify-end gap-1 px-1 pb-2 font-semibold @min-[2.5rem]:flex @min-[4.75rem]:px-2 @min-[7rem]:px-4 @min-[7rem]:pb-3">
                <span className="display text-sm @min-[3.5rem]:text-lg @min-[4.75rem]:text-2xl @min-[7rem]:text-4xl">
                  {share}%
                </span>
                <span className="hidden truncate leading-tight @min-[4.75rem]:block">{shortName}</span>
                <span className="text-sm leading-tight @min-[4.75rem]:hidden">{initials(name)}</span>
              </p>
            </div>
          ),
      )}
    </div>
  );
}

function Person({ person, hasFiles }: { person: ReportPerson; hasFiles: boolean }) {
  const { name, index, isViewer, share, words, tasks, sentence } = person;

  return (
    <li className="flex gap-3 py-5 first:pt-0">
      <Avatar name={name} color={personClass(index)} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="min-w-0 text-lg leading-snug font-bold break-words">
            {name}
            {isViewer && <span className="font-normal text-muted"> (you)</span>}
          </h3>
          {share !== null && <p className="display shrink-0 text-3xl">{share}%</p>}
        </div>
        <p className="mt-1">{sentence}</p>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm empty:hidden">
          {hasFiles && (
            <>
              <Count label="Written" value={counted(words.wrote, "word")} />
              <Count label="Edited" value={words.edited} />
              <Count label="Together" value={words.together} />
            </>
          )}
          {tasks.total > 0 && <Count label="Tasks" value={`${tasks.done} of ${tasks.total}`} />}
        </dl>
      </div>
    </li>
  );
}

function Count({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-muted">{label}</dt>
      <dd className="font-bold">{value}</dd>
    </div>
  );
}
