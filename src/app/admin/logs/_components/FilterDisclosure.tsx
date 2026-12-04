"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The board's filters: always open on a wide screen; on a phone folded behind « Filtrer » unless a filter
 * is in use. Rendered open on the server, so the filters work without JavaScript.
 */
export function FilterDisclosure({ active, children }: { active: boolean; children: ReactNode }) {
  const details = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 640px)");
    const sync = () => {
      if (details.current) details.current.open = wide.matches || active;
    };
    sync();
    wide.addEventListener("change", sync);
    return () => wide.removeEventListener("change", sync);
  }, [active]);

  return (
    <details ref={details} open className="group mt-8">
      <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[6px] border border-thread px-4 font-semibold text-silk sm:hidden">
        Filtrer{active ? " (actif)" : ""}
        <span aria-hidden="true" className="text-mist transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      {children}
    </details>
  );
}
