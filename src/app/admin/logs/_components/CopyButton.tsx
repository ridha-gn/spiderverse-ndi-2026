"use client";

import { useState } from "react";
import { clientLogger } from "@/lib/logger/client";

/** Copies `text` to the clipboard and confirms it out loud for screen readers. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState<"idle" | "done" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("done");
    } catch (error) {
      clientLogger.exception("Logs · Copier pour l’équipe dev", error);
      setStatus("failed");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={copy}
        data-track={label}
        className="rounded-xl bg-primary px-4 py-2.5 font-semibold text-white hover:bg-primary-700"
      >
        {label}
      </button>
      <span role="status" className="text-sm">
        {status === "done" && <span className="text-success-700">Copié&nbsp;! Collez-le dans un message.</span>}
        {status === "failed" && (
          <span className="text-danger-700">Copie impossible&nbsp;: sélectionnez le texte ci-dessous.</span>
        )}
      </span>
    </div>
  );
}
