import { NextResponse, type NextRequest } from "next/server";
import { wantsText } from "./app/terminal/client";

// Two jobs, before any page is served:
//
// 1. A terminal (curl, wget…) gets the museum as plain text, at the same address
//    as the web page (challenge « curl-moi ça », src/app/terminal/).
// 2. jury.spiderverse-ndi.xyz shows the Jury Hub at its root. Every other path on
//    that host is the same app, so relative links from the hub keep working.
export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const host = request.headers.get("host") ?? "";
  const jury = host.startsWith("jury.") && pathname === "/";

  // An answer to a souvenir only exists in the terminal: a browser opening it goes to the souvenir.
  const answer = /^\/salles\/([a-z]+)\/([a-z0-9-]+)(\/\d+)?\/?$/.exec(pathname);

  if (wantsText(request.headers, searchParams)) {
    const target = request.nextUrl.clone();
    target.pathname = `/terminal${jury ? "/jury" : pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(target);
  }
  if (answer) {
    const target = request.nextUrl.clone();
    target.pathname = `/salles/${answer[1]}`;
    target.search = "";
    target.hash = answer[2];
    return NextResponse.redirect(target);
  }
  if (jury) return NextResponse.rewrite(new URL("/jury", request.url));
  return NextResponse.next();
}

export const config = {
  // Every page address. Not the API, the logs dashboard, Next.js files, or files with an extension
  // (models, images, the Draco decoder): those are never pages, for a browser or for curl.
  matcher: ["/((?!api/|admin|terminal|_next/|.*\\..*).*)"],
};
