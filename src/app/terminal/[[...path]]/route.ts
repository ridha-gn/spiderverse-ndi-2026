import { logError } from "@/lib/logger";
import { baseUrl } from "../client";
import { render } from "../render";

// The text version of the museum. src/proxy.ts sends terminal clients here
// (curl https://spiderverse-ndi.xyz/salles/espace → /terminal/salles/espace);
// it can also be opened directly: /terminal/salles/espace.

export const dynamic = "force-dynamic";

const HEADERS = {
  "content-type": "text/plain; charset=utf-8",
  // The same address answers HTML or text depending on the client: caches must keep both apart.
  vary: "User-Agent, Accept",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

export async function GET(request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const url = new URL(request.url);
  const path = "/" + ((await params).path ?? []).join("/");
  try {
    const { status, body } = render(baseUrl(request.headers, url.protocol.replace(":", "")), path, url.searchParams);
    return new Response(body, { status, headers: HEADERS });
  } catch (error) {
    await logError("Musée · Terminal", error, { route: `GET ${path}`, userAgent: request.headers.get("user-agent") });
    return new Response("Le musée a rencontré une erreur. Réessayez dans un instant.\n", { status: 500, headers: HEADERS });
  }
}
