"use client";

import { ErrorPage } from "@/frontend/shared/ErrorPage";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorPage error={error} retry={retry} />;
}
