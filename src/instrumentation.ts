import type { Instrumentation } from "next";

/** Turns "/app/api/questions/route" into "API /api/questions", "/app/quiz/page" into "Page /quiz". */
function componentFromRoute(routePath: string, routeType: string): string {
  const path =
    routePath
      .replace(/^\/?(src\/)?app/, "")
      .replace(/\/(page|route|layout)$/, "")
      .replace(/\/\([^)]+\)/g, "") || "/";
  if (routeType === "route") return `API ${path}`;
  if (routeType === "action") return `Action ${path}`;
  if (routeType === "proxy") return "Proxy";
  return `Page ${path}`;
}

/**
 * Called by Next.js for every uncaught server error (Server Components,
 * route handlers, server actions). Errors already caught by withLogging()
 * never reach this hook, so nothing is logged twice.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { logError } = await import("@/lib/logger");
    const header = (name: string) => {
      const value = request.headers[name];
      return Array.isArray(value) ? value[0] : value;
    };
    const digest =
      typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : undefined;
    await logError(componentFromRoute(context.routePath, context.routeType), error, {
      route: `${request.method} ${request.path}`,
      requestId: digest,
      userAgent: header("user-agent"),
      sessionId: header("x-session-id"),
      context: { routePath: context.routePath, routeType: context.routeType, renderSource: context.renderSource },
    });
  } catch (hookError) {
    console.error("[instrumentation] onRequestError failed", hookError);
  }
};
