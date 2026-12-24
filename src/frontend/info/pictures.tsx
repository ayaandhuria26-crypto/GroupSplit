import type { ReactNode } from "react";
import { Avatar } from "@/frontend/shared/Avatar";
import { GoogleDocsIcon, GoogleSlidesIcon } from "@/frontend/shared/brandIcons";
import { SIZE_LABELS } from "@/frontend/tasks/labels";
import { SIZE_POINTS } from "@/middle/tasks/agreement";

// Small pictures for the help and privacy pages. The word counts in them come
// from running the same sentences through scoring/Contributions.py.

const MAYA = "person-2";
const LEO = "person-1";

export function TypoExample() {
  return (
    <WritingExample result="Maya still has all 12 words. Leo gets 1 edited word, the underlined one.">
      <Turn name="Maya" color={MAYA} did="writes">
        <Marked>By 1935 the dust had reached Washinton and nobody could ignore it.</Marked>
      </Turn>
      <Turn name="Leo" color={LEO} did="fixes a word">
        <Marked by={MAYA}>
          By 1935 the dust had reached{" "}
          <span className={`${LEO} underline decoration-(--person) decoration-4 underline-offset-4`}>Washington</span> and
          nobody could ignore it.
        </Marked>
      </Turn>
    </WritingExample>
  );
}

export function RewriteExample() {
  return (
    <WritingExample result="Leo wrote 8 of the words. &ldquo;The dust&rdquo; is still Maya&rsquo;s.">
      <Turn name="Maya" color={MAYA} did="writes">
        <Marked>The dust was really bad for farms.</Marked>
      </Turn>
      <Turn name="Leo" color={LEO} did="rewrites most of it">
        <Marked by={MAYA}>The dust</Marked>{" "}
        <Marked>choked cattle, killed crops and made people sick.</Marked>
      </Turn>
    </WritingExample>
  );
}

function WritingExample({ result, children }: { result: ReactNode; children: ReactNode }) {
  return (
    <figure className="my-2 rounded-xl bg-surface p-5 sm:p-6">
      <div className="grid gap-4">{children}</div>
      <figcaption className="mt-4 border-t border-foreground/15 pt-4 font-bold">{result}</figcaption>
    </figure>
  );
}

// `color` also reaches the sentence, so a plain <Marked> is in this person's colour.
function Turn({ name, color, did, children }: { name: string; color: string; did: string; children: ReactNode }) {
  return (
    <div className={color}>
      <p className="flex items-center gap-2 font-semibold">
        <Avatar name={name} color={color} size="sm" />
        {name} {did}
      </p>
      <p className="mt-1.5 text-lg leading-loose">{children}</p>
    </div>
  );
}

// A pen marks the words while you scroll, like in the report.
function Marked({ by = "", children }: { by?: string; children: ReactNode }) {
  return (
    <span className={`marked sweep-view ${by}`}>
      <span className="pen">{children}</span>
    </span>
  );
}

const TASKS = [
  { title: "Make the title slide", size: "S" },
  { title: "Find five good sources", size: "M" },
  { title: "Write the middle part", size: "L" },
] as const;

export function SizeExamples() {
  return (
    <ul className="my-2 divide-y divide-foreground/15 rounded-xl bg-surface px-5 sm:px-6">
      {TASKS.map(({ title, size }) => (
        <li key={size} className="flex items-center justify-between gap-4 py-4">
          <span>
            <span className="block font-bold">{title}</span>
            <span className="text-muted">
              {SIZE_LABELS[size].name}, {SIZE_LABELS[size].points}
            </span>
          </span>
          <span aria-hidden="true" className="flex gap-1">
            {Array.from({ length: SIZE_POINTS[size] }, (_, block) => (
              <span key={block} className="h-7 w-7 rounded bg-foreground" />
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

// Google ends the connection after 7 days, and the reminder shows for the last 2.
export function DriveWeek() {
  return (
    <figure className="my-2">
      <div aria-hidden="true" className="grid grid-cols-8 gap-1 font-bold">
        {[1, 2, 3, 4, 5, 6, 7].map((day) => (
          <span
            key={day}
            className={`flex h-14 items-center justify-center rounded ${day > 5 ? "bg-brand text-ink" : "bg-surface"}`}
          >
            {day}
          </span>
        ))}
        <span className="flex h-14 items-center justify-center rounded border-2 border-dashed border-input text-sm text-muted">
          off
        </span>
      </div>
      <figcaption className="mt-2 text-sm text-muted">
        Days 1 to 5: connected. Days 6 and 7: GroupSplit reminds you. After that it&rsquo;s off until you reconnect.
      </figcaption>
    </figure>
  );
}

const DRIVE_FILES = "doc doc slides DOC doc slides doc SLIDES doc doc slides doc".split(" ");

export function DrivePicture() {
  return (
    <figure className="my-2 rounded-xl bg-surface p-5 sm:p-6">
      <div aria-hidden="true" className="grid h-36 grid-cols-6 place-items-center">
        {DRIVE_FILES.map((file, index) => {
          const Icon = file.toLowerCase() === "doc" ? GoogleDocsIcon : GoogleSlidesIcon;
          const linked = file === file.toUpperCase();
          return linked ? (
            <span key={index} className="rounded-lg border-2 border-foreground bg-background p-2">
              <Icon className="h-10" />
            </span>
          ) : (
            <Icon key={index} className="h-10 opacity-25 grayscale" />
          );
        })}
      </div>
      <figcaption className="mt-4 border-t border-foreground/15 pt-4 font-bold">
        A Drive with twelve files, and a group that linked two. GroupSplit can open those two.
      </figcaption>
    </figure>
  );
}
