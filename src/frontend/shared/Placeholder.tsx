import { fieldLabel } from "./styles";

// Grey shapes that stand in for a page while its data loads.

// Exactly as big as the words it replaces, so nothing moves when they arrive.
// Only the outer part blinks, so lines that touch each other stay one shade of grey.
export function PlaceholderText({ children }: { children: string }) {
  return (
    <span aria-hidden="true" className="motion-safe:animate-pulse">
      <span className="rounded-md bg-current opacity-10 box-decoration-clone">
        <span className="invisible">{children}</span>
      </span>
    </span>
  );
}

// For a page's main heading: screen readers hear "Loading…" there.
export function PlaceholderTitle({ children }: { children: string }) {
  return (
    <>
      <span className="sr-only">Loading…</span>
      <PlaceholderText>{children}</PlaceholderText>
    </>
  );
}

export function PlaceholderBlock({ className }: { className: string }) {
  return <div aria-hidden="true" className={`rounded-xl bg-surface motion-safe:animate-pulse ${className}`} />;
}

// A list with a picture at the start of each row. "row" is the height of a real one.
export function PlaceholderList({ rows, row, className = "" }: { rows: number; row: string; className?: string }) {
  return (
    <div aria-hidden="true" className={`divide-y divide-border ${className}`}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={`flex gap-4 py-5 ${row}`}>
          <span className="h-9 w-9 shrink-0 rounded-full bg-surface motion-safe:animate-pulse" />
          <span className="flex-1 rounded-xl bg-surface motion-safe:animate-pulse" />
        </div>
      ))}
    </div>
  );
}

// A field of a form, with its real name above it.
export function PlaceholderField({ label, field = "h-12" }: { label: string; field?: string }) {
  return (
    <div>
      <p className={fieldLabel}>{label}</p>
      <PlaceholderBlock className={`mt-2 ${field}`} />
    </div>
  );
}
