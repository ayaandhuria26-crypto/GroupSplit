"use client";

import "./globals.css";
import { archivo } from "./fonts";
import { ErrorPage } from "@/frontend/shared/ErrorPage";

// Replaces the whole document when even the layout fails.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="min-h-dvh font-sans antialiased">
        <title>Something went wrong · GroupSplit</title>
        <ErrorPage error={error} retry={retry} />
      </body>
    </html>
  );
}
