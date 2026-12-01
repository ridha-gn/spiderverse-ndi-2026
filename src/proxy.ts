import { NextResponse, type NextRequest } from "next/server";

// jury.spiderverse-ndi.xyz shows the Jury Hub at its root. Every other path on
// that host is the same app, so relative links from the hub keep working.
export function proxy(request: NextRequest) {
  const host = request.headers.get("host") ?? "";
  if (host.startsWith("jury.")) {
    return NextResponse.rewrite(new URL("/jury", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/",
};
