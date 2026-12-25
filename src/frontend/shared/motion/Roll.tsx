"use client";

import { useLayoutEffect, useRef } from "react";
import { isStill } from "./ink";

// A number that rolls to its new value: up when it grew, down when it got smaller.
// When the page opens it just stands there.
export function Roll({ value }: { value: number | string }) {
  const number = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);

  useLayoutEffect(() => {
    const before = shown.current;
    const place = number.current;
    shown.current = value;
    if (before === value || !place || isStill()) return;
    for (const running of place.getAnimations()) running.cancel();

    // The old number stands above or below the new one (motion.css). Both move
    // together, behind a window that is one line high.
    const side = parseInt(String(value)) > parseInt(String(before)) ? -100 : 100;
    place.dataset.before = String(before);
    place.style.setProperty("--side", `${side}%`);
    const rolling = place.animate(
      {
        transform: [`translateY(${-side}%)`, "none"],
        clipPath: [`inset(${side}% -1em ${-side}%)`, "inset(0% -1em 0%)"],
      },
      { duration: 400, easing: "cubic-bezier(0.2, 0.75, 0.2, 1)" },
    );
    rolling.onfinish = () => {
      delete place.dataset.before;
    };
  }, [value]);

  return (
    <span ref={number} className="roll">
      {value}
    </span>
  );
}
