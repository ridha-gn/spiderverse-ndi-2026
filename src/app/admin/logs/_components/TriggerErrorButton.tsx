"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { clientLogger, trackingHeaders } from "@/lib/logger/client";

/**
 * « Déclencher une erreur » — asks the server to run a query on a table that
 * does not exist. It is a real error, caught and logged like any other, and
 * completely harmless. The dashboard then shows it within seconds.
 */
export function TriggerErrorButton({ variant = "primary" }: { variant?: "primary" | "light" }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "sending" | "done" | "failed">("idle");

  async function trigger() {
    setState("sending");
    try {
      const response = await fetch("/api/logs/demo", {
        method: "POST",
        headers: trackingHeaders(),
      });
      // 202 = the voluntary error happened and was logged.
      if (response.status === 202) {
        setState("done");
        router.refresh();
      } else {
        setState("failed");
      }
    } catch (error) {
      clientLogger.exception("Logs · Déclencher une erreur", error);
      setState("failed");
    }
  }

  const style =
    variant === "light"
      ? "border-silk/70 text-silk hover:bg-silk/10"
      : "border-bug/70 text-silk hover:bg-bug/10";

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={trigger}
        disabled={state === "sending"}
        data-track="Déclencher une erreur"
        className={`inline-flex min-h-11 items-center justify-center rounded-[6px] border px-4 font-semibold transition-colors disabled:opacity-60 ${style}`}
      >
        <Icon name="eclair" className="mr-1.5 text-bug" />
        {state === "sending" ? "Déclenchement…" : "Déclencher une erreur"}
      </button>
      <p role="status" className="text-sm text-silk empty:hidden">
        {state === "done" && "Erreur déclenchée ! Elle apparaît en haut du tableau des incidents."}
        {state === "failed" && "Trop d’essais d’affilée : réessayez dans une minute."}
      </p>
    </div>
  );
}
