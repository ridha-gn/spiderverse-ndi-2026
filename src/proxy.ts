import { NextResponse, type NextRequest } from "next/server";
import { wantsText } from "./app/terminal/client";
import { pageOf, shortOf, subdomainOf } from "./lib/subdomains";

// Two jobs, before any page is served:
//
// 1. A terminal (curl, wget…) gets the museum as plain text, at the same address
//    as the web page (challenge « curl-moi ça », src/app/terminal/).
// 2. Each challenge has its own subdomain (src/lib/subdomains.ts): its root shows
//    that challenge's page, and its own pages have short addresses there
//    (cyber-escape.…/mission). Every other path on a subdomain is the same app,
//    so links between pages keep working.
export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const subdomain = subdomainOf(request.headers.get("host"));
  const site = pathname === "/" ? subdomain : null;
  const rewrite = (path: string) => {
    const target = request.nextUrl.clone();
    target.pathname = path;
    return NextResponse.rewrite(target);
  };

  // A challenge's own page at its short address; the long address on that subdomain sends there.
  if (subdomain) {
    const page = pageOf(subdomain, pathname);
    if (page) return rewrite(page);
    const short = shortOf(subdomain, pathname);
    if (short) {
      const target = request.nextUrl.clone();
      target.pathname = short;
      return NextResponse.redirect(target);
    }
  }

  if (wantsText(request.headers, searchParams)) {
    if (site?.text || site?.home) return rewrite(site.text ?? site.home!);
    return rewrite(`/terminal${pathname === "/" ? "" : pathname}`);
  }

  // An answer to a souvenir only exists in the terminal: a browser opening it goes to the souvenir.
  const answer = /^\/salles\/([a-z]+)\/([a-z0-9-]+)(\/\d+)?\/?$/.exec(pathname);
  if (answer) {
    const target = request.nextUrl.clone();
    target.pathname = `/salles/${answer[1]}`;
    target.search = "";
    target.hash = answer[2];
    return NextResponse.redirect(target);
  }
  if (site?.home) return rewrite(site.home);
  return NextResponse.next();
}

export const config = {
  // Every page address. Not the API, the logs dashboard, Next.js files, files with an extension
  // (models, images, the Draco decoder), or the Cyber Escape's fake portal (/escape/…, the same raw
  // pages for a browser and for curl): those are never museum pages, for a browser or for curl.
  matcher: ["/((?!api/|admin|terminal|escape|_next/|.*\\..*).*)"],
};
