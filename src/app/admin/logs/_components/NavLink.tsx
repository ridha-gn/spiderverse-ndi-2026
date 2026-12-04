"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** A sidebar link that knows when it is the current page (incident pages count as « Incidents »). */
export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const path = usePathname();
  const current =
    href === "/admin/logs" ? path === href || (path.startsWith("/admin/logs/") && !path.startsWith("/admin/logs/scenario")) : path.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className="flex min-h-11 items-center whitespace-nowrap rounded-[6px] px-3 text-mist transition-colors hover:bg-raised hover:text-silk aria-[current=page]:bg-raised aria-[current=page]:text-silk aria-[current=page]:shadow-[inset_2px_0_0_var(--color-glow)]"
    >
      {children}
    </Link>
  );
}
