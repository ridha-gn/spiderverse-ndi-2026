import type { ReactNode } from "react";
import type { IconName } from "@/content/museum";

// Exhibit illustrations drawn in code (original artwork, see CREDITS.md).
// Decorative: every exhibit is fully described by its text.
// To add one: add its name to IconName in src/content/museum.ts, then a drawing here.

const dot = (cx: number, cy: number, r = 1.6) => <circle cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />;

const PATHS: Record<IconName, ReactNode> = {
  // Espace
  comete: (
    <>
      <path d="M8 10l20 14M6 22l16 9M18 6l14 12" strokeOpacity=".45" />
      <path d="M30 36c1-8 11-11 19-6c7 5 8 15 1 20c-6 4-16 2-19-4c-2-3-2-6-1-10z" />
      <rect x="36" y="20" width="8" height="6" rx="1" fill="currentColor" stroke="none" />
      <path d="M37 26l-3 5M40 26v5M43 26l3 5" />
    </>
  ),
  onde: (
    <>
      {dot(27, 28, 5)}
      {dot(38, 37, 3)}
      <path d="M32 18a14 14 0 0 1 0 28a14 14 0 0 1 0-28" strokeOpacity=".8" />
      <path d="M32 9a23 23 0 0 1 0 46a23 23 0 0 1 0-46" strokeOpacity=".45" strokeDasharray="5 5" />
    </>
  ),
  fusee: (
    <>
      <path d="M32 8c7 6 9 16 9 26H23c0-10 2-20 9-26z" />
      <path d="M23 30l-6 8h6m18-8l6 8h-6" />
      <circle cx="32" cy="24" r="3" />
      <path d="M28 40v6m8-6v6M14 54h36" />
    </>
  ),
  "trou-noir": (
    <>
      {dot(32, 32, 9)}
      <path d="M12 32a20 20 0 0 1 40 0" strokeWidth="5" strokeOpacity=".5" />
      <path d="M52 32a20 20 0 0 1-40 0" strokeWidth="3" />
    </>
  ),
  telescope: (
    <>
      <path d="M32 12l9 5.2v10.4L32 32.8l-9-5.2V17.2z" />
      <path d="M41 27.6l9 5.2v10.4l-9 5.2-9-5.2V32.8zM23 27.6l9 5.2v10.4l-9 5.2-9-5.2V32.8z" />
      <path d="M12 54h40" />
    </>
  ),
  pousse: (
    <>
      <path d="M8 50c8-6 40-6 48 0M32 48V28" />
      <path d="M32 34c-10 0-13-6-13-12c9 0 13 5 13 12zM32 28c0-8 4-12 12-12c0 8-4 12-12 12z" />
    </>
  ),
  antenne: (
    <>
      <path d="M8 52c8-5 40-5 48 0M16 30a16 16 0 0 0 32 0zM32 30V16M32 46v4" />
      <circle cx="32" cy="14" r="2.5" />
      <path d="M22 10a14 14 0 0 1 20 0" strokeOpacity=".5" strokeDasharray="3 4" />
    </>
  ),
  // Santé
  coeur: <path d="M32 52S12 40 12 26a10 10 0 0 1 20-4a10 10 0 0 1 20 4c0 14-20 26-20 26z" />,
  vaccin: (
    <g transform="rotate(45 32 32)">
      <rect x="26" y="16" width="12" height="28" rx="2" />
      <path d="M32 6v10M26 6h12M32 44v14M26 24h5M26 30h5M26 36h5" />
    </g>
  ),
  adn: (
    <>
      <path d="M22 8c0 12 20 12 20 24s-20 12-20 24M42 8c0 12-20 12-20 24s20 12 20 24" />
      <path d="M25 16h14M27 32h10M25 48h14" strokeOpacity=".6" />
    </>
  ),
  bouclier: (
    <>
      <path d="M32 8l18 6v14c0 12-8 22-18 28c-10-6-18-16-18-28V14z" />
      <path d="M24 30l6 6 11-12" />
    </>
  ),
  // Planète
  soleil: (
    <>
      <circle cx="32" cy="26" r="9" />
      <path d="M32 6v6M32 40v6M12 26h6M46 26h6M18 12l4 4M42 36l4 4M46 12l-4 4M18 40l4-4M10 56h44" />
    </>
  ),
  feuille: (
    <>
      <path d="M14 50c0-22 12-36 36-36c0 24-14 36-36 36z" />
      <path d="M14 50l24-24" />
    </>
  ),
  eolienne: (
    <>
      <path d="M32 56V31M32 25V8M34.6 29.5l14 9M29.4 29.5l-14 9M22 56h20" />
      <circle cx="32" cy="28" r="3" />
    </>
  ),
  terre: (
    <>
      <circle cx="32" cy="32" r="22" />
      <path d="M10 32h44M32 10c-10 8-10 36 0 44M32 10c10 8 10 36 0 44" />
    </>
  ),
  vague: (
    <path d="M6 24c6-6 12-6 18 0s12 6 18 0s12-6 16 0M6 36c6-6 12-6 18 0s12 6 18 0s12-6 16 0M6 48c6-6 12-6 18 0s12 6 18 0s12-6 16 0" />
  ),
  patte: (
    <>
      <path d="M32 34c-8 0-13 6-13 11c0 5 5 6 13 6s13-1 13-6c0-5-5-11-13-11z" />
      <circle cx="17" cy="27" r="4" />
      <circle cx="27" cy="17" r="4" />
      <circle cx="37" cy="17" r="4" />
      <circle cx="47" cy="27" r="4" />
    </>
  ),
  accord: (
    <>
      <rect x="16" y="8" width="32" height="48" rx="3" />
      <path d="M24 20h16M24 28h16M24 36h8M30 44l5 5 9-10" />
    </>
  ),
  goutte: (
    <>
      <path d="M32 8c10 14 16 22 16 30a16 16 0 0 1-32 0c0-8 6-16 16-30z" />
      <path d="M24 40c0 5 3 8 8 8" strokeOpacity=".5" />
    </>
  ),
  // Numérique
  telephone: (
    <>
      <rect x="20" y="8" width="24" height="48" rx="5" />
      <path d="M28 14h8" />
      {dot(32, 49)}
    </>
  ),
  reseau: (
    <>
      <path d="M32 19v12M28 39L18 46M36 39l10 7" />
      <circle cx="32" cy="14" r="5" />
      <circle cx="14" cy="48" r="5" />
      <circle cx="50" cy="48" r="5" />
      <circle cx="32" cy="36" r="5" />
    </>
  ),
  cadenas: (
    <>
      <rect x="16" y="28" width="32" height="24" rx="4" />
      <path d="M22 28v-8a10 10 0 0 1 20 0v8M32 41v5" />
      {dot(32, 39, 2.5)}
    </>
  ),
  puce: (
    <>
      <rect x="20" y="20" width="24" height="24" rx="3" />
      <rect x="27" y="27" width="10" height="10" />
      <path d="M26 12v8M32 12v8M38 12v8M26 44v8M32 44v8M38 44v8M12 26h8M12 32h8M12 38h8M44 26h8M44 32h8M44 38h8" />
    </>
  ),
  livre: (
    <>
      <path d="M32 18c-6-5-14-6-22-4v34c8-2 16-1 22 4c6-5 14-6 22-4V14c-8-2-16-1-22 4z" />
      <path d="M32 18v34" />
    </>
  ),
  molecule: (
    <>
      <path d="M25 22l14 2M22 26l6 12M36 42l8 3M42 29l-8 9" />
      <circle cx="20" cy="20" r="6" />
      <circle cx="44" cy="24" r="5" />
      <circle cx="30" cy="44" r="7" />
      <circle cx="48" cy="46" r="4" />
    </>
  ),
  // Société
  personnes: (
    <>
      <circle cx="32" cy="18" r="6" />
      <circle cx="14" cy="26" r="5" />
      <circle cx="50" cy="26" r="5" />
      <path d="M20 50c0-9 5-16 12-16s12 7 12 16M6 50c0-7 3-12 8-12M58 50c0-7-3-12-8-12" />
    </>
  ),
  ecole: (
    <>
      <path d="M6 26l26-12 26 12-26 12z" />
      <path d="M16 32v12c8 6 24 6 32 0V32M58 26v14" />
    </>
  ),
  outil: <path d="M44 10a10 10 0 0 0-11 13L12 44l8 8 21-21a10 10 0 0 0 13-11l-7 7-7-2-2-7z" />,
  ampoule: (
    <>
      <path d="M22 28a10 10 0 1 1 20 0c0 6-5 8-5 14H27c0-6-5-8-5-14z" />
      <path d="M27 48h10M29 54h6" />
    </>
  ),
  loupe: (
    <>
      <circle cx="28" cy="28" r="14" />
      <path d="M39 39l15 15" />
      {dot(24, 25)}
      {dot(32, 30)}
      {dot(27, 33, 1.2)}
    </>
  ),
};

export function ExhibitIcon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  );
}
