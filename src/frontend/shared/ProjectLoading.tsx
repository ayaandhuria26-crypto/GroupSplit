import type { ReactNode } from "react";
import { STATUS_LABELS } from "@/frontend/tasks/labels";
import { LoadingNav } from "./AccountMenu";
import { PlaceholderBlock, PlaceholderField, PlaceholderList, PlaceholderText } from "./Placeholder";
import { ProjectBand, type ProjectTab } from "./ProjectBand";
import { SettingsSection } from "./SettingsSection";
import { ShellFrame } from "./ShellFrame";
import { fieldLabel, sectionHeading } from "./styles";

// What a project's pages show while their data loads. The band and the tabs are
// the real ones, headings that never change are real too, and everything else
// has the size and the place it has on the real page.
function ProjectLoading({ tab, narrow, children }: { tab: ProjectTab; narrow?: boolean; children: ReactNode }) {
  return (
    <ShellFrame nav={<LoadingNav />} band={<ProjectBand current={tab} />} narrow={narrow} loading>
      <p role="status" className="sr-only">
        Loading…
      </p>
      {children}
    </ShellFrame>
  );
}

const twoColumns = "grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start";
const largeHeading = "display text-3xl sm:text-4xl";

export function OverviewLoading() {
  return (
    <ProjectLoading tab="overview">
      <div className="grid grid-cols-1 gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end">
        <div>
          <p className="mb-2">
            <PlaceholderText>Earth science</PlaceholderText>
          </p>
          <p className="display text-4xl sm:text-5xl">
            <PlaceholderText>2 of 6 tasks done</PlaceholderText>
          </p>
          <PlaceholderBlock className="mt-5 h-5" />
          <p className="mt-3">
            <PlaceholderText>1 in progress, 3 to do</PlaceholderText>
          </p>
        </div>
        <PlaceholderBlock className="h-23 lg:h-28" />
      </div>
      <div className={`mt-10 ${twoColumns}`}>
        <PlaceholderBlock className="h-80" />
        <div>
          <h2 className={sectionHeading}>The group</h2>
          <PlaceholderList rows={3} row="h-26" className="mt-2" />
        </div>
      </div>
    </ProjectLoading>
  );
}

export function TasksLoading() {
  return (
    <ProjectLoading tab="tasks">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <div>
          <p className={largeHeading}>
            <PlaceholderText>4 of 12 points done</PlaceholderText>
          </p>
          <p className="mt-2 max-w-xl">
            <PlaceholderText>The split counts once the whole group agrees to it.</PlaceholderText>
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <PlaceholderBlock className="h-12 sm:w-34" />
            <PlaceholderBlock className="h-12 sm:w-28" />
          </div>
          <PlaceholderBlock className="mt-3 h-24" />
        </div>
        <div>
          <h3 className="text-lg font-bold">Who&rsquo;s doing how much</h3>
          <PlaceholderBlock className="mt-3 h-8" />
          <PlaceholderBlock className="mt-3 h-31 sm:h-18" />
        </div>
      </div>
      <div className="mt-8 h-11 border-b border-border" />
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {Object.values(STATUS_LABELS).map((label) => (
          <div key={label} className="h-96 rounded-2xl bg-surface px-4 py-3 sm:px-5">
            <h3 className="text-lg font-bold">{label}</h3>
          </div>
        ))}
      </div>
    </ProjectLoading>
  );
}

export function TaskFormLoading({ title }: { title: string }) {
  return (
    <ProjectLoading tab="tasks" narrow>
      <h2 className={sectionHeading}>{title}</h2>
      <div className="mt-6 grid grid-cols-1 gap-6">
        <PlaceholderField label="Task" />
        <PlaceholderField label="Size" field="h-31 sm:h-24" />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-4">
          <PlaceholderField label="Who’s doing it" />
          <PlaceholderField label="Due date" />
        </div>
        <PlaceholderField label="Details" field="h-20" />
        <PlaceholderBlock className="h-12 sm:w-80" />
      </div>
    </ProjectLoading>
  );
}

export function RubricLoading() {
  return (
    <ProjectLoading tab="tasks" narrow>
      <h2 className={largeHeading}>Tasks from a rubric</h2>
      <p className="mt-3 mb-6 text-lg">
        <PlaceholderText>
          Paste the rubric or the assignment, and get a list of tasks to start from. The text stays on your device.
        </PlaceholderText>
      </p>
      <PlaceholderField label="Rubric or assignment" field="h-78" />
      <PlaceholderBlock className="mt-7 h-12 sm:w-36" />
    </ProjectLoading>
  );
}

export function ChatLoading() {
  return (
    <ProjectLoading tab="chat">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-12">
        <PlaceholderBlock className="my-1 h-11 lg:h-35" />
        <div>
          <p className="display text-2xl sm:text-3xl">
            <PlaceholderText>Whole group</PlaceholderText>
          </p>
          <PlaceholderBlock className="mt-3 h-72" />
          <p className={`mt-6 ${fieldLabel}`}>Your message</p>
          <p className="mt-1 text-sm">
            <PlaceholderText>Only your group can read it. They also see that you’ve read theirs.</PlaceholderText>
          </p>
          <PlaceholderBlock className="mt-2 h-19" />
        </div>
      </div>
    </ProjectLoading>
  );
}

export function MeetLoading() {
  return (
    <ProjectLoading tab="overview">
      <p className={largeHeading}>
        <PlaceholderText>When are you free?</PlaceholderText>
      </p>
      <p className="mt-2 max-w-2xl text-lg">
        <PlaceholderText>For “Practice the talk”. Mark every hour that works for you, in Eastern time.</PlaceholderText>
      </p>
      <div className={`mt-8 ${twoColumns}`}>
        <PlaceholderBlock className="h-96" />
        <PlaceholderBlock className="h-72" />
      </div>
    </ProjectLoading>
  );
}

export function FilesLoading() {
  return (
    <ProjectLoading tab="files">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-x-12">
        <div>
          <p className={largeHeading}>
            <PlaceholderText>2 linked files</PlaceholderText>
          </p>
          <p className="mt-2 text-lg">
            <PlaceholderText>Both are being tracked.</PlaceholderText>
          </p>
          <PlaceholderList rows={2} row="h-30" className="mt-3" />
        </div>
        <PlaceholderBlock className="h-116" />
      </div>
    </ProjectLoading>
  );
}

export function ReportLoading() {
  return (
    <ProjectLoading tab="report">
      <p className={largeHeading}>
        <PlaceholderText>Who did what so far</PlaceholderText>
      </p>
      <PlaceholderBlock className="mt-6 h-24 sm:h-32" />
      <p className="mt-3 text-sm">
        <PlaceholderText>Worked out from 2 linked files and 6 finished tasks.</PlaceholderText>
      </p>
      <div className={`mt-8 ${twoColumns}`}>
        <PlaceholderList rows={4} row="h-40" className="-mt-5" />
        <PlaceholderBlock className="h-96" />
      </div>
    </ProjectLoading>
  );
}

export function SubmitLoading() {
  return (
    <ProjectLoading tab="submit">
      <p className={largeHeading}>
        <PlaceholderText>Turn in your project</PlaceholderText>
      </p>
      <div className={`mt-8 ${twoColumns}`}>
        <div>
          <p className="max-w-xl text-lg">
            <PlaceholderText>
              Finish what’s still open, or turn in anyway. Your teacher will see what was open.
            </PlaceholderText>
          </p>
          <PlaceholderList rows={3} row="h-34" className="mt-3" />
        </div>
        <PlaceholderBlock className="h-110" />
      </div>
    </ProjectLoading>
  );
}

export function ProjectSettingsLoading() {
  return (
    <ProjectLoading tab="settings">
      <div>
        <SettingsSection id="details" title="Details">
          <div className="grid grid-cols-1 gap-6">
            <PlaceholderField label="Project name" />
            <PlaceholderField label="Class" />
            <PlaceholderField label="Due date" field="h-25" />
            <PlaceholderBlock className="h-12 w-36" />
          </div>
        </SettingsSection>
        <SettingsSection id="people" title="People">
          <PlaceholderList rows={3} row="h-19" className="-mt-5" />
        </SettingsSection>
      </div>
    </ProjectLoading>
  );
}
