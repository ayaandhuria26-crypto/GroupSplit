// Starts a movement by script, for what CSS can't do by itself. Nothing moves
// for people who turned movement off.
export function animate(element: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.animate(keyframes, options);
}
