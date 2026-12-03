// The fake portal's responses: HTML or text, never cached, never indexed. Shared by the routes of /escape.

export function html(body: string, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", ...extra },
  });
}

export function plain(body: string, status = 200, type = "text/plain; charset=utf-8"): Response {
  return new Response(body, { status, headers: { "Content-Type": type, "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
}
