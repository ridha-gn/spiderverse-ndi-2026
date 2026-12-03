"use client";

// « Conforme by design »: tells the server « this page was viewed », once per page, and nothing else.
// No cookie, no identifier, nothing written in the browser. Not sent when the visitor has said no on
// /confidentialite (a choice kept on the device), or when the browser asks sites not to track
// (Global Privacy Control or Do Not Track).

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { AUDIENCE_API, OPT_OUT_KEY } from "../_lib/audience";

/** True when this device should not be counted. */
export function countingRefused(): boolean {
  try {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.globalPrivacyControl === true || nav.doNotTrack === "1") return true;
    return window.localStorage.getItem(OPT_OUT_KEY) === "1";
  } catch {
    return false; // storage unavailable: no choice was saved
  }
}

export function AudienceBeacon() {
  const path = usePathname();
  useEffect(() => {
    if (!path || countingRefused()) return;
    const body = JSON.stringify({ path });
    try {
      // sendBeacon survives leaving the page; a plain fetch is the fallback. Both are fire-and-forget.
      if (!navigator.sendBeacon?.(AUDIENCE_API, new Blob([body], { type: "text/plain" }))) {
        void fetch(AUDIENCE_API, { method: "POST", body, keepalive: true, credentials: "omit" }).catch(() => undefined);
      }
    } catch {
      // Counting is never worth an error for the visitor.
    }
  }, [path]);
  return null;
}
