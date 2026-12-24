"use client";

import { useActionState, useEffect, useRef } from "react";
import { addReportCommentAction, deleteReportCommentAction } from "@/middle/report/input/actions";
import type { CommentView, ReportInput } from "@/middle/report/input/load";
import { COMMENT_MAX } from "@/middle/report/input/messages";
import { Avatar } from "@/frontend/shared/Avatar";
import { formatDay } from "@/frontend/shared/formatDate";
import { Notice } from "@/frontend/shared/Notice";
import { personClass } from "@/frontend/shared/people";
import { SubmitButton } from "@/frontend/shared/SubmitButton";
import { dangerButton, fieldLabel, primaryButton, sectionHeading, textInput } from "@/frontend/shared/styles";

export function ReportComments({
  input: { projectId, isOpen, comments },
}: {
  input: Pick<ReportInput, "projectId" | "isOpen" | "comments">;
}) {
  const [added, add, adding] = useActionState(addReportCommentAction, null);
  const [deleted, remove] = useActionState(deleteReportCommentAction, null);
  const box = useRef<HTMLTextAreaElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLParagraphElement>(null);

  const newest = [added, deleted].filter((answer) => answer !== null).sort((a, b) => b.at - a.at)[0];
  // This one is shown under the box, together with what was written.
  const problem = added && !added.ok ? added : null;

  // A button that was switched off while it was sending loses the focus.
  useEffect(() => {
    if (added && !added.ok) box.current?.focus();
    else if (added && document.activeElement === document.body) button.current?.focus();
  }, [added]);
  useEffect(() => {
    if (deleted && document.activeElement === document.body) status.current?.focus();
  }, [deleted]);

  return (
    <section aria-labelledby="comments-heading" className={isOpen && comments.length === 0 ? "print:hidden" : undefined}>
      <h2 id="comments-heading" className={sectionHeading}>
        Comments
      </h2>
      {isOpen && (
        <p className="mt-2 print:hidden">
          For what the numbers can&rsquo;t know, like &ldquo;I made the poster on paper&rdquo; or &ldquo;we wrote part 2
          together on my laptop&rdquo;.
        </p>
      )}

      {comments.length > 0 ? (
        <ol className="mt-6 grid grid-cols-1 gap-6">
          {comments.map((comment) => (
            <li key={comment.id} className="flex gap-3">
              <Avatar name={comment.name} color={personClass(comment.index)} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-semibold break-words">{comment.name}</span>
                  <time dateTime={comment.createdAt} className="text-sm text-muted">
                    {formatDay(new Date(comment.createdAt))}
                  </time>
                </p>
                <p className="mt-1 break-words whitespace-pre-wrap">{comment.body}</p>
                {isOpen && comment.isViewer && <DeleteComment projectId={projectId} comment={comment} action={remove} />}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        !isOpen && <p className="mt-2 text-muted">Nobody in the group wrote a comment.</p>
      )}

      {isOpen && (
        <div className="print:hidden">
          {/* Always on the page, because screen readers only read out changes to something that was already there. */}
          <p ref={status} role="status" tabIndex={-1} className="font-medium outline-none">
            {newest && newest !== problem && (
              <span key={newest.at} className={`mt-4 block ${newest.ok ? "text-good" : "text-bad"}`}>
                {newest.message}
              </span>
            )}
          </p>
          <form action={add} noValidate className="mt-6">
            <input type="hidden" name="projectId" value={projectId} />
            <label htmlFor="report-comment" className={fieldLabel}>
              Your comment
            </label>
            <p id="comment-readers" className="mt-1 text-sm text-muted">
              Your group, your teacher and anyone who has the teacher&rsquo;s link can read it.
            </p>
            <textarea
              ref={box}
              id="report-comment"
              name="body"
              rows={4}
              required
              maxLength={COMMENT_MAX}
              defaultValue={added?.body}
              aria-invalid={problem ? true : undefined}
              aria-describedby={problem ? "comment-readers comment-error" : "comment-readers"}
              className={`mt-2 scroll-mt-28 ${textInput}`}
            />
            {problem && (
              <div className="mt-3">
                <Notice tone="error" id="comment-error">
                  {problem.message}
                </Notice>
              </div>
            )}
            <button ref={button} type="submit" disabled={adding} className={`${primaryButton} mt-3`}>
              {adding ? "Adding…" : "Add comment"}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

// Opens to ask first. <details> works even before the page's scripts load.
function DeleteComment({
  projectId,
  comment,
  action,
}: {
  projectId: string;
  comment: CommentView;
  action: (formData: FormData) => void;
}) {
  return (
    <details className="text-sm print:hidden">
      <summary className="flex min-h-11 w-fit list-none items-center font-semibold text-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
        Delete
      </summary>
      <form action={action}>
        <input type="hidden" name="projectId" value={projectId} />
        <input type="hidden" name="commentId" value={comment.id} />
        <p className="text-muted">This can&rsquo;t be undone.</p>
        <SubmitButton pendingText="Deleting…" className={`${dangerButton} mt-2`}>
          Yes, delete my comment
        </SubmitButton>
      </form>
    </details>
  );
}
