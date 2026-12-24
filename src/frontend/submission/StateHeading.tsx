"use client";

import { useEffect, useRef } from "react";

// Turning in and taking back change the whole page, and the button that was
// pressed is gone. The keyboard and screen readers carry on from the new heading.
export function StateHeading({ text }: { text: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(text);

  useEffect(() => {
    if (shown.current === text) return;
    shown.current = text;
    heading.current?.focus();
  }, [text]);

  return (
    <h2 ref={heading} tabIndex={-1} className="display text-3xl outline-none sm:text-4xl">
      {text}
    </h2>
  );
}
