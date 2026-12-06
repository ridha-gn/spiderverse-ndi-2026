import type { LogLevel } from "@/db/schema";

// « La Toile »: the logs' palette. The same values are set as CSS variables inside `.theme-logs` in
// src/app/globals.css (only there: the global values serve the museum and the other challenges);
// theme.test.ts keeps both in step and checks every text colour reads at 4.5:1 or more.
export const TOILE = {
  night: "#11152A",
  panel: "#171C36",
  raised: "#1F2546",
  thread: "#2B3258",
  silk: "#DCE1FF",
  mist: "#A7ADD3",
  bug: "#FF7A6E",
  warning: "#F2B84B",
  glow: "#9DB0FF",
  crema: "#E7C29A",
} as const;

/** The signal colour of each level, as used by badges, the web and the hourly strip. */
export const LEVEL_COLOR: Record<LogLevel, string> = { error: TOILE.bug, warning: TOILE.warning, info: TOILE.glow };

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two "#RRGGBB" colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Opacity of `panel` in the glass surfaces (.logs-glass-card on the login, .logs-glass on the board). */
export const GLASS = { card: 0.6, panel: 0.85 } as const;

/** "#RRGGBB" of `over` painted at `alpha` (0 to 1) on top of `under`. */
export function mix(over: string, under: string, alpha: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) => Math.round(channel(over, i) * alpha + channel(under, i) * (1 - alpha)))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;
}
