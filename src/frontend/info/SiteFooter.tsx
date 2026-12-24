import Link from "next/link";

const LINKS = [
  { href: "/help", label: "Help" },
  { href: "/privacy", label: "Privacy" },
  { href: "/feedback", label: "Feedback" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p className="text-muted">A student research project. It shows evidence and never gives a grade.</p>
        <nav aria-label="Footer" className="-mx-2 flex">
          {LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className="flex min-h-11 items-center rounded-md px-2 font-semibold hover:underline">
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
