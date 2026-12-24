"use client";

import { TeacherErrorPage } from "@/frontend/submission/teacher/TeacherErrorPage";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <TeacherErrorPage error={error} retry={retry} />;
}
