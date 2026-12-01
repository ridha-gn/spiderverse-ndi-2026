// Spiderverse logo « Bug attrapé »: a corner web that caught a bug.
// Original artwork by the team (see CREDITS.md). Single source of truth:
// src/app/icon.svg must stay identical (checked by logo-svg.test.ts).
//
// Drawn on a 64×64 grid with strokes thick enough to stay readable at 16 px.

export const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#4F46E5"/>
  <g fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M8 8H56M8 8L50.5 25.6M8 8L48 48M8 8L25.6 50.5M8 8V56"/>
    <polyline points="26,8 24.6,14.9 20.7,20.7 14.9,24.6 8,26"/>
    <polyline points="43,8 40.3,21.4 32.7,32.7 21.4,40.3 8,43"/>
  </g>
  <g transform="rotate(-45 45 45)">
    <g stroke="#14B8A6" stroke-width="2.2" stroke-linecap="round">
      <path d="M40.5 44.5L36.5 42.5M40.5 48.5L36.5 49.5M49.5 44.5L53.5 42.5M49.5 48.5L53.5 49.5"/>
    </g>
    <ellipse cx="45" cy="47" rx="5.2" ry="7" fill="#14B8A6" stroke="#fff" stroke-width="1.4"/>
    <circle cx="45" cy="38.4" r="3" fill="#14B8A6" stroke="#fff" stroke-width="1.4"/>
  </g>
</svg>
`;
