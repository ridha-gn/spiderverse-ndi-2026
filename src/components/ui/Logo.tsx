import { LOGO_SVG } from "./logo-svg";

/**
 * The Spiderverse logo (« Bug attrapé »). Decorative by default because it
 * always sits next to the written name; pass `label` when it stands alone.
 */
export function Logo({ size = 32, label, className = "" }: { size?: number; label?: string; className?: string }) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`inline-block shrink-0 [&>svg]:size-full ${className}`}
      style={{ width: size, height: size }}
      // Static, trusted markup from logo-svg.ts (no user input).
      dangerouslySetInnerHTML={{ __html: LOGO_SVG }}
    />
  );
}
