"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/logger/client";

// Error boundary for every page under the root layout.
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // Server errors carry a digest and were already logged by instrumentation.ts.
    const hasDigest = typeof error === "object" && error !== null && "digest" in error;
    if (!hasDigest) reportClientError("Interface", error, { kind: "error-boundary" });
  }, [error]);

  return (
    <main id="contenu" className="mx-auto w-full max-w-xl px-4 py-16 text-center">
      <h1 className="text-3xl font-bold">Oups, un petit souci&nbsp;!</h1>
      <p className="mt-3 text-ink-muted">
        Cette page n’a pas pu s’afficher. L’erreur a été enregistrée et notre équipe peut la retrouver.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-6 rounded-xl bg-primary px-5 py-3 font-semibold text-white hover:bg-primary-700"
      >
        Réessayer
      </button>
    </main>
  );
}
