import { initials } from "./people";

// The person's name is always written nearby, so the circle itself is hidden
// from screen readers.
export function Avatar({ name, color, size = "md" }: { name: string; color: string; size?: "sm" | "md" }) {
  const sizing = size === "sm" ? "h-6 w-6 text-[0.625rem]" : "h-9 w-9 text-xs";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-(--person) font-bold text-ink ${sizing} ${color}`}
    >
      {initials(name)}
    </span>
  );
}
