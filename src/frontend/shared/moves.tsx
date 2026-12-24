import { ViewTransition, type ReactNode } from "react";

// The things that travel when a page changes. transitions.css says how.
//
// A link says which way it goes, for example transitionTypes={["forward"]}.
// The ways are "open-project", "close-project", "forward" and "back". A change
// without one of these happens at once.

// A project's folder on the dashboard is the band on the project's own pages.
// The id is there because two things with the same name on one page would stop
// every movement.
export function ProjectShape({ id, children }: { id: string; children: ReactNode }) {
  return (
    <ViewTransition name={`folder-${id}`} default="none" share={ways("folder-opens", "folder-closes")}>
      {children}
    </ViewTransition>
  );
}

// The project's name: small on the folder, large in the band.
export function ProjectTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <ViewTransition name={`name-${id}`} default="none" share={ways("name-grows", "name-shrinks")}>
      {children}
    </ViewTransition>
  );
}

function ways(open: string, close: string) {
  return { "open-project": open, "close-project": close, default: "none" };
}

// The white tab of the page you are on.
export function WhiteTab({ children }: { children: ReactNode }) {
  return (
    <ViewTransition name="project-tab" default="none" share={{ forward: "tab", back: "tab", default: "none" }}>
      {children}
    </ViewTransition>
  );
}

// Around every page. The old page is a picture that fades away on top of the new
// one, and the new one is the real page, so it can be clicked straight away. It
// has to stand outside every other element, or React leaves it alone.
export function Page({ loading, children }: { loading: boolean; children: ReactNode }) {
  const exit = {
    "open-project": "page-leaves",
    "close-project": "page-leaves",
    forward: "page-leaves",
    back: "page-leaves",
    default: loading ? "placeholder-leaves" : "none",
  };
  return (
    <ViewTransition default="none" exit={exit}>
      {children}
    </ViewTransition>
  );
}
