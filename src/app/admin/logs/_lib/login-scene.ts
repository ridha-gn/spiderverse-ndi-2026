import type { LogLevel } from "@/db/schema";

// The login page's web, shared by its 3D scene (connexion/_three/web-scene.ts) and the entry page's flat
// drawing (un-cafe-deux-sucres/WebMark.tsx). Decorative: the drops are fixed, never real incidents, because
// the login page is public and shown before anyone signs in.

/** A drop caught in the web: `f` is its distance from the hub (fraction of the radius), `size` is relative (1 = largest). */
export type WebDrop = { hours: number; f: number; size: number; level: LogLevel };

/** The first four are the entry page's drawing; the 3D scene adds the last two. */
export const WEB_DROPS: readonly WebDrop[] = [
  { hours: 2.2, f: 0.84, size: 1, level: "error" },
  { hours: 2.0, f: 0.6, size: 0.38, level: "warning" },
  { hours: 16.4, f: 0.84, size: 0.46, level: "error" },
  { hours: 9.5, f: 0.36, size: 0.31, level: "info" },
  { hours: 13.1, f: 0.66, size: 0.3, level: "info" },
  { hours: 21.6, f: 0.46, size: 0.35, level: "warning" },
];

/** Angle of an hour on the 24-hour web, in radians, y pointing up: 0 h at the top, clockwise. */
export function webAngle(hours: number): number {
  return Math.PI / 2 - (hours / 24) * 2 * Math.PI;
}

/** How far the web bellies away from the camera at a distance `r` from the hub (deepest at the hub). */
export function webDepth(r: number, radius: number): number {
  return -0.55 * (1 - (r / radius) ** 2);
}

export function webPoint(hours: number, r: number, radius: number): { x: number; y: number; z: number } {
  const a = webAngle(hours);
  return { x: r * Math.cos(a), y: r * Math.sin(a), z: webDepth(r, radius) };
}

export type SceneMode = "flat" | "still" | "live";

/** Flat drawing without WebGL or when saving data, one still 3D frame for reduced motion, else animated. */
export function sceneMode(env: { webgl: boolean; saveData: boolean; reducedMotion: boolean }): SceneMode {
  if (!env.webgl || env.saveData) return "flat";
  return env.reducedMotion ? "still" : "live";
}
