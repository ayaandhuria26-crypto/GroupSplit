import { Suspense, type ReactNode } from "react";
import { loadShellViewer } from "@/middle/projects/viewer";
import { AccountMenu, LoadingNav } from "./AccountMenu";
import { NavLinks } from "./NavLinks";
import { ShellFrame } from "./ShellFrame";

export { BackLink, PageTitle } from "./PageTitle";

// Every signed-in page: a coloured band with the menu and the page's title,
// then the page itself. The page doesn't wait for the name in the corner.
export function AppShell({ band, narrow, children }: { band: ReactNode; narrow?: boolean; children: ReactNode }) {
  return (
    <ShellFrame
      nav={
        <Suspense fallback={<LoadingNav />}>
          <ViewerNav />
        </Suspense>
      }
      band={band}
      narrow={narrow}
    >
      {children}
    </ShellFrame>
  );
}

async function ViewerNav() {
  const viewer = await loadShellViewer();
  if (!viewer) return null;

  return (
    <>
      <NavLinks />
      <AccountMenu name={viewer.name} />
    </>
  );
}
