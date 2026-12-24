"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/projects", label: "Projects", move: "close-project" },
  { href: "/connectors", label: "Connectors", move: "forward" },
];

export function NavLinks() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="flex gap-1 self-stretch print:hidden">
      {LINKS.map((link) => {
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            transitionTypes={[link.move]}
            aria-current={active ? "page" : undefined}
            className={`flex items-center border-b-4 px-2 pt-1 text-sm font-semibold sm:px-3 sm:text-base ${
              active ? "border-current" : "border-transparent text-band-muted hover:text-band-foreground"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
