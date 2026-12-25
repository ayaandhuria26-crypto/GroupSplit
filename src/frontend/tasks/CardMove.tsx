import { ViewTransition, type ReactNode } from "react";
import "./board.css";

// Around every card. One that changes places slides there, so people see where it
// went, and one that goes to another column is lifted on its way. board.css says
// how. The id is in the name because two cards with the same name would stop every
// movement.
export function CardMove({ id, children }: { id: string; children: ReactNode }) {
  return (
    <ViewTransition name={`task-${id}`} default="none" update="card" share="card-moves" enter="card-arrives" exit="card-leaves">
      {children}
    </ViewTransition>
  );
}
