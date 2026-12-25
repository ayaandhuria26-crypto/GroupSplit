"use client";

import { useEffect, useRef } from "react";
import { ink } from "@/frontend/shared/motion/ink";
import { personClass } from "@/frontend/shared/people";

// Turning in and taking back change the whole page, and the button that was
// pressed is gone. The keyboard and screen readers carry on from the new heading.
// Turning in is something the whole group did, so everybody's color runs over it.
export function StateHeading({ text, groupSize = 0 }: { text: string; groupSize?: number }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(text);

  useEffect(() => {
    if (shown.current === text) return;
    shown.current = text;
    heading.current?.focus();
    if (groupSize > 0) ink(heading.current, { people: Array.from({ length: groupSize }, (_, index) => personClass(index)) });
  }, [text, groupSize]);

  return (
    <h2 ref={heading} tabIndex={-1} className="display relative isolate w-fit text-3xl outline-none sm:text-4xl">
      {text}
    </h2>
  );
}
