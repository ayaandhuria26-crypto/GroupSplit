"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeftIcon } from "./icons";
import { PlaceholderBlock, PlaceholderTitle } from "./Placeholder";

// The page with the QR code (InviteScreen.tsx) before the code is there.
export function InviteLoading() {
  const { id } = useParams<{ id: string }>();

  return (
    <div className="flex min-h-dvh flex-col bg-brand px-4 pb-4 text-ink [--ring:var(--color-ink)] [--surface:#f4f4f2] sm:px-8 sm:pb-8">
      <header className="flex min-h-16 items-center">
        <Link
          href={`/projects/${id}`}
          transitionTypes={["back"]}
          className="inline-flex min-h-11 items-center gap-2 rounded-md font-semibold hover:underline"
        >
          <ArrowLeftIcon />
          Back to the project
        </Link>
      </header>

      <main className="grid flex-1 content-center gap-8 rounded-2xl bg-white p-5 sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center lg:gap-12">
        <PlaceholderBlock className="mx-auto aspect-square w-full max-w-md lg:w-[min(44vw,100dvh-10rem)] lg:max-w-none" />
        <div className="@container min-w-0">
          <h1 className="display text-[clamp(1.75rem,3.4vw,4rem)]">
            <PlaceholderTitle>Join our project</PlaceholderTitle>
          </h1>
          <PlaceholderBlock className="mt-[0.35em] h-[14cqw]" />
          <PlaceholderBlock className="mt-6 h-40 lg:mt-[4cqw]" />
        </div>
      </main>
    </div>
  );
}
