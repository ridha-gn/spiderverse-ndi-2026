import { NextResponse, type NextRequest } from "next/server";
import { pageOf, shortOf, subdomainOf } from "./lib/subdomains";

// Each challenge has its own subdomain (src/lib/subdomains.ts): its root shows
// that challenge's page, and its own pages have short addresses there
// (cyber-escape.…/mission). Every other path on a subdomain is the same app,
// so links between pages keep working.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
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

  if (site?.home) return rewrite(site.home);
  return NextResponse.next();
}

export const config = {
  // Every page address. Not the API, the logs dashboard, Next.js files, files with an extension
  // (models, images, the Draco decoder), or the Cyber Escape's fake portal (/escape/…): those are
  // never a challenge's page.
  matcher: ["/((?!api/|admin|escape|_next/|.*\\..*).*)"],
};
