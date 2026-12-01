"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Re-fetches the server data every few seconds so new errors appear on their own. */
export function AutoRefresh({ seconds = 5 }: { seconds?: number }) {
  const router = useRouter();
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => window.clearInterval(id);
  }, [paused, router, seconds]);

  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
      <span aria-hidden="true" className={`size-2 rounded-full ${paused ? "bg-ink-muted" : "bg-success"}`} />
      {paused ? "Mise à jour automatique en pause" : `Mise à jour automatique toutes les ${seconds} s`}
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        className="inline-flex min-h-11 items-center font-semibold text-primary-700 underline underline-offset-4"
      >
        {paused ? "Reprendre" : "Mettre en pause"}
      </button>
    </p>
  );
}
