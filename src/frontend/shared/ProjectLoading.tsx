import type { ReactNode } from "react";
import { LoadingNav } from "./AccountMenu";
import { PlaceholderBlock, PlaceholderText } from "./Placeholder";
import { ProjectBand, type ProjectTab } from "./ProjectBand";
import { SettingsSection } from "./SettingsSection";
import { ShellFrame } from "./ShellFrame";
import { sectionHeading } from "./styles";

// What a project's pages show while their data loads. The band and the tabs are
// the real ones, and each heading has the size it has on the real page.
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

export function OverviewLoading() {
  return (
    <ProjectLoading tab="overview">
      <div className="grid grid-cols-1 gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end">
        <div>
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
      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <PlaceholderBlock className="h-72" />
        <PlaceholderBlock className="h-72" />
      </div>
    </ProjectLoading>
  );
}

export function TasksLoading() {
  return (
    <ProjectLoading tab="tasks">
      <p className="display text-3xl sm:text-4xl">
        <PlaceholderText>4 of 12 points done</PlaceholderText>
      </p>
      <p className="mt-2">
        <PlaceholderText>Everyone has agreed to every size.</PlaceholderText>
      </p>
      <PlaceholderBlock className="mt-5 h-12 sm:w-36" />
      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <PlaceholderBlock className="h-72" />
        <PlaceholderBlock className="h-72" />
        <PlaceholderBlock className="h-72" />
      </div>
    </ProjectLoading>
  );
}

export function FilesLoading() {
  return (
    <ProjectLoading tab="files">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
        <div>
          <p className="display text-3xl sm:text-4xl">
            <PlaceholderText>2 linked files</PlaceholderText>
          </p>
          <p className="mt-2 text-lg">
            <PlaceholderText>All tracked from here on.</PlaceholderText>
          </p>
          <PlaceholderBlock className="mt-8 h-20" />
          <PlaceholderBlock className="mt-5 h-20" />
        </div>
        <PlaceholderBlock className="h-80" />
      </div>
    </ProjectLoading>
  );
}

export function ReportLoading() {
  return (
    <ProjectLoading tab="report">
      <p className="display text-3xl sm:text-4xl">
        <PlaceholderText>Who did what</PlaceholderText>
      </p>
      <p className="mt-2 text-lg">
        <PlaceholderText>Worked out from 2 files and 6 tasks.</PlaceholderText>
      </p>
      <PlaceholderBlock className="mt-6 h-16" />
      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <PlaceholderBlock className="h-96" />
        <PlaceholderBlock className="h-72" />
      </div>
    </ProjectLoading>
  );
}

export function SubmitLoading() {
  return (
    <ProjectLoading tab="submit">
      <p className="display text-3xl sm:text-4xl">
        <PlaceholderText>Turn in your project</PlaceholderText>
      </p>
      <div className="mt-8 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <PlaceholderBlock className="h-72" />
        <PlaceholderBlock className="h-60" />
      </div>
    </ProjectLoading>
  );
}

export function ProjectSettingsLoading() {
  return (
    <ProjectLoading tab="settings">
      <div>
        <SettingsSection id="details" title="Details">
          <PlaceholderBlock className="h-80" />
        </SettingsSection>
        <SettingsSection id="people" title="People">
          <PlaceholderBlock className="h-40" />
        </SettingsSection>
      </div>
    </ProjectLoading>
  );
}

export function TaskFormLoading({ title }: { title: string }) {
  return (
    <ProjectLoading tab="tasks" narrow>
      <h2 className={sectionHeading}>{title}</h2>
      <div className="mt-6 grid grid-cols-1 gap-6">
        <PlaceholderBlock className="h-20" />
        <PlaceholderBlock className="h-36" />
        <PlaceholderBlock className="h-20" />
      </div>
    </ProjectLoading>
  );
}
