import type { ReactNode } from "react";

// Small interface icons drawn in code by the team (MIT, see CREDITS.md), used instead of emojis:
// emojis look different on every system and screen readers read them aloud.
// Decorative by default (aria-hidden): the text next to the icon says what it means.

export type IconName = "cafe" | "eclair" | "valide" | "croix" | "bravo" | "cle" | "etoile" | "chrono" | "lecture" | "cadenas" | "bouclier";

const PATHS: Record<IconName, ReactNode> = {
  // A cup with steam.
  cafe: (
    <>
      <path d="M4 10h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" />
      <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" />
      <path d="M8 3.5c-.8 1 .8 2 0 3M12 3.5c-.8 1 .8 2 0 3" />
    </>
  ),
  // A lightning bolt.
  eclair: <path d="M13 2 5 13.5h6L10 22l8-11.5h-6z" />,
  // A check mark.
  valide: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  // A cross.
  croix: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  // Confetti bursting from a cone.
  bravo: (
    <>
      <path d="M4 20 8.5 8.5l7 7z" />
      <path d="M14 4.5v2M19.5 10h-2M17.5 6.5l-1.5 1.5M12.5 9.5c.5-1.5 2-2.5 3.5-2.5" />
    </>
  ),
  // A key.
  cle: (
    <>
      <circle cx="8" cy="15" r="4.5" />
      <path d="m11.2 11.8 8.3-8.3M16 7l2.5 2.5M14 9l2 2" />
    </>
  ),
  // A stopwatch.
  chrono: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 13.5V9.5M10 2.5h4M18.5 6.5l1.5-1.5" />
    </>
  ),
  // A play triangle.
  lecture: <path d="M7 4.5v15l12.5-7.5z" />,
  // A padlock.
  cadenas: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2" />
    </>
  ),
  // A shield.
  bouclier: <path d="M12 3 5 5.5v6c0 4.3 2.9 7.6 7 9.5c4.1-1.9 7-5.2 7-9.5v-6z" />,
  // A four-pointed star, for the imagined souvenirs.
  etoile: <path d="M12 3c.7 4.6 4.4 8.3 9 9c-4.6.7-8.3 4.4-9 9c-.7-4.6-4.4-8.3-9-9c4.6-.7 8.3-4.4 9-9z" />,
};

type Props = {
  name: IconName;
  /** Size in pixels (default 1em, so the icon follows the text). */
  size?: number | string;
  className?: string;
  /** Give a label only when the icon is alone and carries meaning. */
  label?: string;
};

export function Icon({ name, size = "1em", className = "", label }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`inline-block shrink-0 align-[-0.15em] ${className}`}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {PATHS[name]}
    </svg>
  );
}
