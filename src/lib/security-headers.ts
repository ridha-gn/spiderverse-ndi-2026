// The security headers sent with every response of the site (next.config.ts).
// Kept here, apart from the config, so that a test can check them and the page
// « Comment ce jeu est protégé » (Cyber Escape) can show exactly what is sent.
//
// No nonces: most pages are static, and a nonce would force every page to be
// rendered on each request (see the Next.js guide « Content Security Policy »).
// Inline scripts stay allowed for that reason; everything else is closed down.

export type Directive = { name: string; values: readonly string[] };

/** The content security policy, one directive at a time. `dev` adds what the development server needs. */
export function contentSecurityPolicy(dev: boolean): Directive[] {
  return [
    { name: "default-src", values: ["'self'"] },
    // Next.js puts small inline scripts in static pages; React needs eval only in development.
    // The 3D visit compiles Draco's WebAssembly decoder when a compressed model is loaded.
    { name: "script-src", values: ["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'", ...(dev ? ["'unsafe-eval'"] : [])] },
    { name: "style-src", values: ["'self'", "'unsafe-inline'"] },
    // Textures of the 3D models arrive as blobs; small pictures as data: addresses.
    { name: "img-src", values: ["'self'", "blob:", "data:"] },
    { name: "font-src", values: ["'self'"] },
    // The glTF loader fetches each model's textures from blobs it made from the model itself.
    { name: "connect-src", values: ["'self'", "blob:"] },
    { name: "media-src", values: ["'self'", "blob:", "data:"] },
    // Draco's decoder runs in workers made from blobs.
    { name: "worker-src", values: ["'self'", "blob:"] },
    { name: "object-src", values: ["'none'"] },
    { name: "base-uri", values: ["'self'"] },
    { name: "form-action", values: ["'self'"] },
    { name: "frame-ancestors", values: ["'none'"] },
  ];
}

export const policyText = (directives: readonly Directive[]): string =>
  directives.map((directive) => `${directive.name} ${directive.values.join(" ")}`).join("; ");

export type Header = { key: string; value: string };

export function securityHeaders(dev: boolean): Header[] {
  return [
    { key: "Content-Security-Policy", value: policyText(contentSecurityPolicy(dev)) },
    // No page of the site may be shown inside another site (older browsers; frame-ancestors for the others).
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Nothing on the site uses the camera, the location or payments. The microphone is for our own pages only (the
    // voice of a shared 3D visit, opened by the visitor); full screen is for the 3D visit.
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), browsing-topics=(), fullscreen=(self)",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
}
