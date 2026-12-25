import { Fragment } from "react";
import type { SizeGuess } from "@/middle/sizes/guess";
import { SIZE_LABELS } from "./labels";

// Says what the AI thinks of a size, and marks the words that made it think so.
export function SizeNote({ guess: { size, because }, says = "picked" }: { guess: SizeGuess; says?: string }) {
  return (
    <>
      GroupSplit&rsquo;s AI {says} {SIZE_LABELS[size].name.toLowerCase()}
      {because.length > 0 && " because of "}
      {because.map((word, index) => (
        <Fragment key={index}>
          {index > 0 && " and "}
          <mark className="reason rounded-sm bg-highlight px-1 text-foreground">{word}</mark>
        </Fragment>
      ))}
      .
    </>
  );
}
