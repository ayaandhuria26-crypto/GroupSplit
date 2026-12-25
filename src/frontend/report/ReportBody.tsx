import type { ReactNode } from "react";
import type { ReportView } from "@/middle/report/types";
import { MarkedFiles } from "./MarkedFiles";
import { Numbers } from "./Numbers";
import { hasShares } from "./sentences";
import { Shares } from "./Shares";

// The whole report, for somebody in the group, for the teacher and for anyone
// who has the teacher's link. The view only holds what that person may see.
export function ReportBody({
  view,
  afterShares,
  isOpen = false,
}: {
  view: ReportView;
  // What people say about the shares, right below them.
  afterShares?: ReactNode;
  // True while the group can still change something.
  isOpen?: boolean;
}) {
  return (
    // Not a grid on paper: there, browsers can leave the first heading of an
    // item alone at the bottom of a page.
    <div className="grid grid-cols-1 gap-16 print:block print:[&>*+*]:mt-10">
      <Shares view={view} isOpen={isOpen} />
      {afterShares && <div className="empty:hidden">{afterShares}</div>}
      {view.details.length > 0 && hasShares(view) && <Numbers view={view} isOpen={isOpen} />}
      {view.files.length > 0 && <MarkedFiles files={view.files} people={view.people} writers={view.writers} />}
    </div>
  );
}
