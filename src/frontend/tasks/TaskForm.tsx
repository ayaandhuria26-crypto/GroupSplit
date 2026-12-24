"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { TaskFormState } from "@/middle/tasks/actions";
import { canChangeSize } from "@/middle/tasks/permissions";
import type { BoardFilter, JoinedMember, Task } from "@/middle/tasks/types";
import { CheckIcon } from "@/frontend/shared/icons";
import { Notice } from "@/frontend/shared/Notice";
import { fieldError, fieldLabel, primaryButton, secondaryButton, textInput, textLink } from "@/frontend/shared/styles";
import { SIZE_LABELS } from "./labels";

const INITIAL_STATE: TaskFormState = {};
const SIZES = ["S", "M", "L"] as const;

export function TaskForm({
  action,
  projectId,
  members,
  task,
  filter,
  backHref,
}: {
  action: (previous: TaskFormState, formData: FormData) => Promise<TaskFormState>;
  projectId: string;
  members: JoinedMember[];
  task: Task | null;
  filter: BoardFilter;
  backHref: string;
}) {
  const [state, formAction] = useActionState(action, INITIAL_STATE);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state.fieldErrors ?? {};

  // Jump to the first problem, so it's read out and easy to fix.
  useEffect(() => {
    if (state.fieldErrors) formRef.current?.querySelector<HTMLElement>("[aria-invalid=true] input, [aria-invalid=true]")?.focus();
  }, [state]);

  const values = state.values ?? {
    title: task?.title ?? "",
    description: task?.description ?? "",
    size: task?.size ?? "M",
    ownerId: task?.ownerId ?? "",
    dueDate: task?.dueDate ?? "",
  };
  // Without this choice, saving would take a finished task away from someone who left.
  const ownerLeft = task?.ownerId && !members.some((member) => member.userId === task.ownerId);

  return (
    <>
      {/* Stays on the page while the form below starts again, so screen readers notice the change. */}
      <div role="status">
        {state.added && (
          <p key={state.round} className="mt-6 flex items-start gap-3 rounded-lg bg-good/10 px-4 py-3 font-medium text-good">
            <CheckIcon className="mt-0.5 h-5 w-5" />
            <span className="min-w-0 break-words">{state.added} is added. What&rsquo;s the next task?</span>
          </p>
        )}
      </div>

      {/* A new key gives the form fresh fields each time the server answers. */}
      <form ref={formRef} key={state.round ?? 0} action={formAction} className="mt-6 grid grid-cols-1 gap-6" noValidate>
        <input type="hidden" name="projectId" value={projectId} />
        <input type="hidden" name="show" value={filter} />
        {task && <input type="hidden" name="taskId" value={task.id} />}

        {state.error && <Notice tone="error">{state.error}</Notice>}

        <div>
          <label htmlFor="title" className={fieldLabel}>
            Task
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            maxLength={200}
            autoComplete="off"
            autoFocus={!task}
            defaultValue={values.title}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? "title-error" : undefined}
            placeholder="Research sources for the intro"
            className={`mt-2 ${textInput}`}
          />
          {errors.title && (
            <p id="title-error" className={fieldError}>
              {errors.title}
            </p>
          )}
        </div>

        {task && !canChangeSize(task) ? (
          <div>
            <p className={fieldLabel}>Size</p>
            <input type="hidden" name="size" value={task.size} />
            <p className="mt-1">
              {SIZE_LABELS[task.size].name}, {SIZE_LABELS[task.size].points}.{" "}
              <span className="text-muted">Your teacher set this, so it can&rsquo;t be changed here.</span>
            </p>
          </div>
        ) : (
          <fieldset aria-invalid={errors.size ? true : undefined} aria-describedby={errors.size ? "size-error" : undefined}>
            <legend className={fieldLabel}>Size</legend>
            <p className="mt-1 text-sm text-muted">The whole group has to agree to it.</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {SIZES.map((size) => (
                <label
                  key={size}
                  className="size-card flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-input px-2 py-3 has-checked:border-foreground has-checked:bg-highlight has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring sm:flex-row sm:gap-4 sm:px-4"
                >
                  <input type="radio" name="size" value={size} defaultChecked={values.size === size} className="sr-only" />
                  <span className="display text-2xl sm:w-6">{size}</span>
                  <span className="text-center text-sm sm:text-left">
                    <span className="block font-semibold">{SIZE_LABELS[size].name}</span>
                    <span className="block text-muted">{SIZE_LABELS[size].points}</span>
                  </span>
                </label>
              ))}
            </div>
            {errors.size && (
              <p id="size-error" className={fieldError}>
                {errors.size}
              </p>
            )}
          </fieldset>
        )}

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-4">
          <div>
            <label htmlFor="ownerId" className={fieldLabel}>
              Who&rsquo;s doing it
            </label>
            <select
              id="ownerId"
              name="ownerId"
              defaultValue={values.ownerId}
              aria-invalid={errors.ownerId ? true : undefined}
              aria-describedby={errors.ownerId ? "ownerId-error" : undefined}
              className={`mt-2 ${textInput}`}
            >
              <option value="">Nobody yet</option>
              {members.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.name}
                </option>
              ))}
              {ownerLeft && <option value={task.ownerId ?? ""}>{task.ownerName ?? "Former member"} (left the group)</option>}
            </select>
            {errors.ownerId && (
              <p id="ownerId-error" className={fieldError}>
                {errors.ownerId}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="dueDate" className={fieldLabel}>
              Due date <span className="font-normal text-muted">(optional)</span>
            </label>
            <input
              id="dueDate"
              name="dueDate"
              type="date"
              defaultValue={values.dueDate}
              aria-invalid={errors.dueDate ? true : undefined}
              aria-describedby={errors.dueDate ? "dueDate-error" : undefined}
              className={`mt-2 ${textInput}`}
            />
            {errors.dueDate && (
              <p id="dueDate-error" className={fieldError}>
                {errors.dueDate}
              </p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="description" className={fieldLabel}>
            Details <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id="description"
            name="description"
            rows={task?.description ? 5 : 2}
            maxLength={2000}
            defaultValue={values.description}
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={errors.description ? "description-error" : undefined}
            className={`mt-2 ${textInput}`}
          />
          {errors.description && (
            <p id="description-error" className={fieldError}>
              {errors.description}
            </p>
          )}
        </div>

        {task && members.length > 1 && (
          <p className="text-sm text-muted">
            A new name, size, owner or details asks everyone to agree again. A new due date doesn&rsquo;t.
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SaveButtons isNew={!task} />
          <Link href={backHref} className={`${textLink} flex min-h-11 items-center justify-center sm:px-3`}>
            {state.added ? "Back to the board" : "Cancel"}
          </Link>
        </div>
      </form>
    </>
  );
}

function SaveButtons({ isNew }: { isNew: boolean }) {
  const { pending, data } = useFormStatus();
  const addingAnother = pending && data.get("then") === "another";

  return (
    <>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending && !addingAnother ? "Saving…" : isNew ? "Add task" : "Save changes"}
      </button>
      {isNew && (
        <button type="submit" name="then" value="another" disabled={pending} className={secondaryButton}>
          {addingAnother ? "Saving…" : "Add and start another"}
        </button>
      )}
    </>
  );
}
