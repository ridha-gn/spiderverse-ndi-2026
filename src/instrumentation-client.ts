// Runs in the browser before the app becomes interactive.
// Captures uncaught errors, unhandled promise rejections, failed images and
// a breadcrumb trail (page views + clicks on elements with data-track).

import { addBreadcrumb, reportClient, reportClientError } from "@/lib/logger/client";

/** Component name: nearest [data-component] ancestor, else "Interface". */
function componentOf(target: EventTarget | null): string {
  if (target instanceof Element) {
    const named = target.closest("[data-component]")?.getAttribute("data-component");
    if (named) return named;
  }
  return "Interface";
}

try {
  addBreadcrumb("page", window.location.pathname);

  // Capture phase also receives resource errors (e.g. an <img> that 404s),
  // which do not bubble to window.
  window.addEventListener(
    "error",
    (event) => {
      const target = event.target;
      if (target instanceof HTMLImageElement || target instanceof HTMLScriptElement || target instanceof HTMLLinkElement) {
        const url = target instanceof HTMLLinkElement ? target.href : target.src;
        reportClient("error", componentOf(target), `Ressource introuvable : ${url}`, {
          kind: "resource",
          tag: target.tagName.toLowerCase(),
          url,
        });
        return;
      }
      reportClientError(componentOf(null), event.error ?? event.message, {
        kind: "uncaught",
        file: event.filename,
        line: event.lineno,
        column: event.colno,
      });
    },
    true,
  );

  window.addEventListener("unhandledrejection", (event) => {
    reportClientError("Interface", event.reason, { kind: "unhandledrejection" });
  });

  document.addEventListener(
    "click",
    (event) => {
      const el = event.target instanceof Element ? event.target.closest("[data-track]") : null;
      if (!el) return;
      const label = el.getAttribute("data-track") || el.textContent || "clic";
      addBreadcrumb("click", label);
    },
    { capture: true },
  );
} catch {
  // Never let monitoring break the page.
}

export function onRouterTransitionStart(url: string): void {
  try {
    addBreadcrumb("page", new URL(url, window.location.href).pathname);
  } catch {
    // ignore
  }
}
