"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/logger/client";

// Last-resort boundary: replaces the root layout, so it renders its own <html>.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const hasDigest = typeof error === "object" && error !== null && "digest" in error;
    if (!hasDigest) reportClientError("Interface", error, { kind: "global-error-boundary" });
  }, [error]);

  return (
    <html lang="fr">
      <body style={{ fontFamily: "system-ui, sans-serif", color: "#14172b", textAlign: "center", padding: "4rem 1rem" }}>
        <h1>Oups, un petit souci&nbsp;!</h1>
        <p>L’application n’a pas pu s’afficher. L’erreur a été enregistrée.</p>
        <button
          type="button"
          onClick={() => retry()}
          style={{ marginTop: 16, padding: "12px 20px", borderRadius: 12, border: 0, background: "#4f46e5", color: "#fff", fontWeight: 600 }}
        >
          Réessayer
        </button>
      </body>
    </html>
  );
}
