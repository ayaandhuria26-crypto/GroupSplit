// Grey shapes that stand in for a page while its data loads.

// Exactly as big as the words it replaces, so nothing moves when they arrive.
export function PlaceholderText({ children }: { children: string }) {
  return (
    <span aria-hidden="true" className="rounded-md bg-current/10 box-decoration-clone motion-safe:animate-pulse">
      <span className="invisible">{children}</span>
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
