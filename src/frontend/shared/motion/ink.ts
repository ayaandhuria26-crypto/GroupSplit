// The highlighter. It marks what just changed, always in the color of the person it
// is about: drawn from left to right, there for a moment, and then dry. How it looks
// is in motion.css.

const DRAW_MS = 320;
const WET_MS = 900;
const DRY_MS = 600;

// Some people turned movement off. For them everything is at its end at once.
export function isStill(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Shows something from left to right, as if a marker draws it right now.
export function draw(thing: Element | null, { wait = 0, time = DRAW_MS } = {}) {
  if (!thing || isStill()) return;
  thing.animate({ clipPath: ["var(--ink-none)", "var(--ink-all)"] }, { delay: wait, duration: time, fill: "backwards" });
}

// Runs over the words of an element, one line after the other. With a list of
// people, each one marks an equal part of the line, and their colors meet.
export function ink(words: HTMLElement | null, { people = [""], wait = 0 } = {}) {
  if (!words || isStill()) return;
  const place = words.getBoundingClientRect();
  const text = document.createRange();
  text.selectNodeContents(words);
  const lines = [...text.getClientRects()];
  const time = DRAW_MS / (lines.length * people.length);

  lines.forEach((line, row) => {
    const width = line.width / people.length;
    people.forEach((person, index) => {
      const stroke = document.createElement("span");
      stroke.className = `ink ${person}`;
      stroke.style.left = `${line.left - place.left + index * width}px`;
      stroke.style.top = `${line.top - place.top}px`;
      stroke.style.width = `${width}px`;
      stroke.style.height = `${line.height}px`;
      words.append(stroke);

      draw(stroke, { wait: wait + (row * people.length + index) * time, time });
      const drying = stroke.animate({ opacity: [1, 0] }, { delay: wait + DRAW_MS + WET_MS, duration: DRY_MS, fill: "forwards" });
      drying.onfinish = () => stroke.remove();
    });
  });
}
