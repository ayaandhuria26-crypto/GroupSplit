"use client";

import { useEffect, useRef } from "react";
import { animate } from "./animate";

// A file that comes into the list while the page is open lights up once, like a
// moved card on the task board: this one was added.
export function LightUpNewFiles({ fileIds }: { fileIds: string[] }) {
  const known = useRef(fileIds);

  useEffect(() => {
    const added = fileIds.filter((id) => !known.current.includes(id));
    known.current = fileIds;
    for (const id of added) {
      const row = document.getElementById(`file-${id}`);
      if (row) lightUpOnceSeen(row);
    }
  }, [fileIds]);

  return null;
}

// On phones the list is above the button that links a file, so the new row is
// often out of view at first.
function lightUpOnceSeen(row: Element) {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      animate(row, [highlighted("var(--highlight)"), highlighted("var(--background)")], {
        duration: 2500,
        easing: "ease-in",
      });
    },
    { threshold: 0.5 },
  );
  observer.observe(row);
}

// The shadows carry the colour a little past the text on both sides.
function highlighted(color: string): Keyframe {
  return { backgroundColor: color, boxShadow: `-0.75rem 0 ${color}, 0.75rem 0 ${color}` };
}
