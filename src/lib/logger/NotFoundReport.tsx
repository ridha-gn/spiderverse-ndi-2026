"use client";

import { useEffect } from "react";
import { clientLogger } from "./client";

/**
 * Put on the 404 page: reports the missing address as a warning, so a broken link shows up on the logs
 * board (the défi asks for problems reported by the web server too). Renders nothing.
 * Only a same-site referrer is kept (the page that holds the broken link); an outside one is dropped.
 */
export function NotFoundReport({ component }: { component: string }) {
  useEffect(() => {
    try {
      const referrer = document.referrer ? new URL(document.referrer) : null;
      const from = referrer && referrer.origin === window.location.origin ? referrer.pathname : null;
      clientLogger.warn(component, `Page introuvable (404) : ${window.location.pathname}`, { kind: "404", from });
    } catch {
      // A broken logger must never break the page.
    }
  }, [component]);
  return null;
}
