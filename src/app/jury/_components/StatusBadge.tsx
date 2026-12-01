"use client";

import { useEffect, useState } from "react";
import { clientLogger } from "@/lib/logger/client";

type Status = "checking" | "online" | "offline";

/** « Application en ligne » badge fed by /api/health (re-checked every minute). */
export function StatusBadge() {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    let cancelled = false;
    async function check() {
      try {
        const response = await fetch("/api/health", { cache: "no-store" });
        const body = (await response.json()) as { db?: boolean };
        if (!cancelled) setStatus(response.ok && body.db ? "online" : "offline");
      } catch (error) {
        clientLogger.exception("Espace jury · badge En ligne", error);
        if (!cancelled) setStatus("offline");
      }
    }
    void check();
    const id = window.setInterval(check, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const styles: Record<Status, string> = {
    checking: "bg-surface text-ink-muted",
    online: "bg-success-50 text-success-700",
    offline: "bg-danger-50 text-danger-700",
  };
  const labels: Record<Status, string> = {
    checking: "Vérification…",
    online: "Application en ligne",
    offline: "Application indisponible",
  };
  const dot: Record<Status, string> = { checking: "bg-ink-muted", online: "bg-success", offline: "bg-danger-700" };

  return (
    <p role="status" className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${styles[status]}`}>
      <span aria-hidden="true" className={`size-2.5 rounded-full ${dot[status]}`} />
      {labels[status]}
    </p>
  );
}
