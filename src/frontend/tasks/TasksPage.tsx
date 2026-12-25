import { taskAction } from "@/middle/tasks/actions";
import type { BoardFilter, TaskBoard } from "@/middle/tasks/types";
import { ProjectShell } from "@/frontend/projects/ProjectShell";
import { Board } from "./Board";
import { BoardActions } from "./BoardActions";
import { KeepFresh } from "./KeepFresh";

export function TasksPage({ board, filter }: { board: TaskBoard; filter: BoardFilter }) {
  return (
    <ProjectShell id={board.project.id} name={board.project.name} current="tasks">
      <BoardActions action={taskAction} saved={board.saved} projectId={board.project.id} filter={filter}>
        <Board board={board} filter={filter} />
      </BoardActions>
      {board.viewer.canEdit && <KeepFresh />}
    </ProjectShell>
  );
}
