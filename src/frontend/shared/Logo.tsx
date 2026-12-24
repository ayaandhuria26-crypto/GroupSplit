// The mark is a G made from a ring with one slice cut away: one person's share.
export const RING_PATH = "M48.07 7.86A29 29 0 1 0 22.33 59.34L30.08 43.84A12 12 0 1 1 40.32 23.36Z";
export const SLICE_PATH = "M44.5 27H60.57A29 29 0 0 1 27.66 60.67Z";

export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className={className}>
      <path d={RING_PATH} className="fill-current dark:fill-brand" />
      <path d={SLICE_PATH} className="fill-current" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark />
      <span className="display text-xl">GroupSplit</span>
    </span>
  );
}
