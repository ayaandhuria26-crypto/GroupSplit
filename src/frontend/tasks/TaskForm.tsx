"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveTaskAction, type TaskFormState } from "@/middle/tasks/actions";
import type { JoinedMember, Task } from "@/middle/tasks/types";
import { errorBanner, fieldError, primaryButton, secondaryButton, textInput } from "@/frontend/shared/styles";
import { SIZE_LABELS, SIZE_SOURCE_LABELS } from "./labels";

const INITIAL_STATE: TaskFormState = {};
const SIZES = ["S", "M", "L"] as const;

export function TaskForm({
  projectId,
  members,
  task,
}: {
  projectId: string;
  members: JoinedMember[];
  task: Task | null;
}) {
  const [state, formAction, pending] = useActionState(saveTaskAction, INITIAL_STATE);
  const errors = state.fieldErrors ?? {};
  const values = state.values ?? {
    title: task?.title ?? "",
    description: task?.description ?? "",
    size: task?.size ?? "M",
    ownerId: task?.ownerId ?? "",
    dueDate: task?.dueDate ?? "",
  };
  const boardHref = `/projects/${projectId}/tasks`;

  return (
    // key resets the uncontrolled inputs when the server sends back new values.
    <form key={JSON.stringify(values)} action={formAction} className="mt-8 grid gap-6" noValidate>
      <input type="hidden" name="projectId" value={projectId} />
      {task && <input type="hidden" name="taskId" value={task.id} />}

      {state.error && (
        <p role="alert" className={errorBanner}>
          {state.error}
        </p>
      )}

      <div>
        <label htmlFor="title" className="block font-medium">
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

      <div>
        <label htmlFor="description" className="block font-medium">
          Details <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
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

      <fieldset>
        <legend className="font-medium">Size</legend>
        <p className="mt-1 text-sm text-muted">
          {SIZE_SOURCE_LABELS.group_agreed}: the whole group has to agree.
          {task && " Changing the size, owner, name or details asks everyone to agree again."}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {SIZES.map((size) => (
            <label
              key={size}
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2.5 has-checked:border-accent has-checked:bg-accent-soft"
            >
              <input type="radio" name="size" value={size} defaultChecked={values.size === size} className="accent-accent" />
              <span>
                <span className="font-mono font-semibold">{size}</span>{" "}
                <span className="text-sm text-muted">{SIZE_LABELS[size].split(" · ")[0]}</span>
                <span className="block text-xs text-muted">{SIZE_LABELS[size].split(" · ")[1]}</span>
              </span>
            </label>
          ))}
        </div>
        {errors.size && <p className={fieldError}>{errors.size}</p>}
      </fieldset>

      <div>
        <label htmlFor="ownerId" className="block font-medium">
          Who&apos;s doing it
        </label>
        <select
          id="ownerId"
          name="ownerId"
          defaultValue={values.ownerId}
          aria-invalid={errors.ownerId ? true : undefined}
          aria-describedby={errors.ownerId ? "ownerId-error" : undefined}
          className={`mt-2 ${textInput} sm:max-w-xs`}
        >
          <option value="">Nobody yet</option>
          {members.map((member) => (
            <option key={member.userId} value={member.userId}>
              {member.name}
            </option>
          ))}
        </select>
        {errors.ownerId && (
          <p id="ownerId-error" className={fieldError}>
            {errors.ownerId}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="dueDate" className="block font-medium">
          Due date <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id="dueDate"
          name="dueDate"
          type="date"
          defaultValue={values.dueDate}
          aria-invalid={errors.dueDate ? true : undefined}
          aria-describedby={errors.dueDate ? "dueDate-error" : undefined}
          className={`mt-2 ${textInput} sm:max-w-xs`}
        />
        {errors.dueDate && (
          <p id="dueDate-error" className={fieldError}>
            {errors.dueDate}
          </p>
        )}
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={boardHref} className={secondaryButton}>
          Cancel
        </Link>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : task ? "Save changes" : "Add task"}
        </button>
      </div>
    </form>
  );
}
