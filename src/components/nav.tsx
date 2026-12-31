"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n/client";

/** At the bottom on phones, within thumb reach. In the header on wider screens. */
export function Nav() {
  const t = useT();
  const path = usePathname();
  const items = [
    { href: "/app", label: t.nav.estimate },
    { href: "/app/quotations", label: t.nav.quotations },
    { href: "/app/clients", label: t.nav.clients },
    { href: "/app/settings", label: t.nav.settings },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:static sm:border-0 sm:bg-transparent sm:pb-0">
      {items.map(({ href, label }) => {
        const current = href === "/app" ? path === href : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className="flex min-h-14 flex-1 items-center justify-center border-t-4 border-transparent px-2 text-center leading-tight aria-[current=page]:border-tarp aria-[current=page]:font-bold aria-[current=page]:text-tarp sm:min-h-12 sm:border-t-0 sm:border-b-4 sm:px-4"
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
