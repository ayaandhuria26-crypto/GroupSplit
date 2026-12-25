import { isStill } from "./ink";

// Something that arrives slides the last bit and settles, like paper.
export function settle(paper: Element | null) {
  if (!paper || isStill()) return;
  paper.animate({ transform: ["translateY(0.75rem)", "none"], opacity: [0, 1] }, { duration: 160, easing: "ease-out" });
}
