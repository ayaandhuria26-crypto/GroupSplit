"use client";

import { useActionState, useRef, useState } from "react";
import { deleteUploadAction, uploadAction, type UploadState } from "@/middle/uploads/actions";
import { ABOUT_MAX, TITLE_MAX } from "@/middle/uploads/messages";
import type { UploadView } from "@/middle/uploads/view";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { Notice } from "@/frontend/shared/Notice";
import { dangerButton, fieldLabel, primaryButton, sectionHeading, textInput } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";
import { shrinkPhoto } from "./shrinkPhoto";
import { UploadList } from "./UploadList";

const ACCEPT = "image/jpeg,image/png,image/webp,.pdf,.docx,.pptx";

export function UploadSection({
  projectId,
  isOpen,
  isDemo,
  uploads,
}: {
  projectId: string;
  isOpen: boolean;
  isDemo: boolean;
  uploads: UploadView[];
}) {
  const [deleted, remove] = useActionState(deleteUploadAction, null);
  if (!isOpen && uploads.length === 0) return null;

  return (
    <section id="uploads" aria-labelledby="uploads-heading" className="scroll-mt-8">
      <h2 id="uploads-heading" className={sectionHeading}>
        Work outside Google
      </h2>
      {isOpen && (
        <p className="mt-2 max-w-xl text-muted">
          A poster, a model, notes on paper: take a photo of it, or add a PDF. It doesn&rsquo;t change anyone&rsquo;s
          percent, but your group sees it here and your teacher gets it with the report.
        </p>
      )}

      {uploads.length > 0 && (
        <UploadList
          uploads={uploads}
          under={(upload) => isOpen && upload.isViewer && <DeleteUpload projectId={projectId} upload={upload} action={remove} />}
        />
      )}
      <FormStatus answer={deleted} />

      {isOpen && (isDemo ? <p className="mt-4 text-muted">This is a demo, so nothing can be uploaded here.</p> : <UploadForm projectId={projectId} />)}
    </section>
  );
}

function UploadForm({ projectId }: { projectId: string }) {
  const [answer, send, sending] = useActionState(async (previous: UploadState | null, formData: FormData) => {
    const file = formData.get("file");
    if (file instanceof File && file.size > 0) formData.set("file", await shrinkPhoto(file));
    return uploadAction(previous, formData);
  }, null);
  const [chosen, setChosen] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const problem = answer && !answer.ok ? answer : null;

  return (
    <form action={send} noValidate className="mt-5 grid max-w-xl grid-cols-1 gap-4 rounded-xl bg-surface p-5">
      <input type="hidden" name="projectId" value={projectId} />
      <div>
        <label htmlFor="upload-file" className={fieldLabel}>
          Photo or file
        </label>
        <input
          ref={input}
          id="upload-file"
          type="file"
          name="file"
          accept={ACCEPT}
          required
          onChange={(event) => setChosen(event.target.files?.[0]?.name.replace(/\.[^.]+$/, "") ?? "")}
          aria-describedby="upload-kinds"
          className="mt-2 block min-h-12 w-full cursor-pointer rounded-lg border-2 border-input bg-background text-base file:mr-3 file:min-h-11 file:cursor-pointer file:border-0 file:bg-foreground file:px-4 file:font-semibold file:text-background"
        />
        <p id="upload-kinds" className="mt-1.5 text-sm text-muted">
          Photo, PDF, Word or PowerPoint, up to 4 MB. Photos are made smaller by themselves.
        </p>
      </div>
      <div>
        <label htmlFor="upload-title" className={fieldLabel}>
          Name
        </label>
        <input
          id="upload-title"
          name="title"
          maxLength={TITLE_MAX}
          placeholder={chosen || undefined}
          defaultValue={problem?.typed?.title}
          className={`mt-2 ${textInput}`}
        />
      </div>
      <div>
        <label htmlFor="upload-about" className={fieldLabel}>
          What did you do?
        </label>
        <textarea
          id="upload-about"
          name="about"
          rows={2}
          required
          maxLength={ABOUT_MAX}
          defaultValue={problem?.typed?.about}
          className={`mt-2 field-sizing-content ${textInput}`}
        />
      </div>
      {answer && (
        <Notice key={answer.at} tone={answer.ok ? "success" : "error"}>
          {answer.message}
        </Notice>
      )}
      <button type="submit" disabled={sending} className={`${primaryButton} w-full sm:w-fit`}>
        {sending ? "Uploading…" : "Upload"}
      </button>
    </form>
  );
}

// Opens to ask first. <details> works even before the page's scripts load.
function DeleteUpload({ projectId, upload, action }: { projectId: string; upload: UploadView; action: (formData: FormData) => void }) {
  return (
    <details className="text-sm">
      <summary className="flex min-h-11 w-fit list-none items-center font-semibold text-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
        Delete<span className="sr-only"> {upload.title}</span>
      </summary>
      <form action={action}>
        <input type="hidden" name="projectId" value={projectId} />
        <input type="hidden" name="uploadId" value={upload.id} />
        <p className="text-muted">This can&rsquo;t be undone.</p>
        <SubmitButton pendingText="Deleting…" className={`${dangerButton} mt-2`}>
          Yes, delete it
        </SubmitButton>
      </form>
    </details>
  );
}
