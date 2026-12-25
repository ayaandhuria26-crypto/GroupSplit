"use client";

import { useActionState } from "react";
import { createClassAction } from "@/middle/classes/actions";
import { CLASS_NAME_MAX } from "@/middle/projects/validation";
import { FormStatus } from "@/frontend/shared/FormStatus";
import { fieldLabel, primaryButton, textInput } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

export function NewClassForm() {
  const [answer, create] = useActionState(createClassAction, null);

  return (
    <form action={create} noValidate className="mt-4">
      <label htmlFor="class-name" className={fieldLabel}>
        Name
      </label>
      <input
        id="class-name"
        name="name"
        maxLength={CLASS_NAME_MAX}
        defaultValue={answer?.typed}
        placeholder="US History, period 3"
        aria-invalid={answer?.ok === false ? true : undefined}
        className={`mt-2 ${textInput}`}
      />
      <FormStatus answer={answer} />
      <SubmitButton pendingText="Making it…" className={`${primaryButton} mt-4 w-full`}>
        Make the class
      </SubmitButton>
    </form>
  );
}
