// The access badges of the reception desk, one per challenge, and what happens when
// one is scanned: the card goes to the reader, access is granted, the camera pulls
// back to a wide shot of the hall, then flies to the receptionist's screen, which
// starts up and shows the challenge. As plain data and pure functions: no 3D and no
// browser here, so the engine, the page and the tests read the same sequence.
//
// These badges are not the visitor's own badge (badge.ts): that one is asked for by
// the receptionist and opens the hall. These two sit beside the reader and only lead
// to a challenge; scanning them changes nothing else.

export type AccessBadgeId = "logs" | "conforme";

export type AccessBadge = {
  id: AccessBadgeId;
  /** The challenge's exact name. */
  name: string;
  /** Its colour: the card's band, the glow, the screen as it starts up. */
  colour: string;
  icon: "cafe" | "bouclier";
  /** Printed on the card like the number of a real access card. */
  number: string;
  /** Where the challenge is. */
  href: string;
};

export const ACCESS_BADGES: readonly AccessBadge[] = [
  {
    id: "logs",
    name: "Un café, deux sucres, trois erreurs dans les logs",
    colour: "#f59e0b",
    icon: "cafe",
    number: "ID 2026-0001",
    href: "https://un-cafe-deux-sucres.spiderverse-ndi.xyz",
  },
  {
    id: "conforme",
    name: "Conforme by design",
    colour: "#14b8a6",
    icon: "bouclier",
    number: "ID 2026-0002",
    href: "/statistiques",
  },
];

export function accessBadge(id: string): AccessBadge | null {
  return ACCESS_BADGES.find((badge) => badge.id === id) ?? null;
}

/**
 * The steps of the sequence. Towards the challenge: scan → granted → wide → screen → boot → open.
 * Back to the reception: unzoom (screen → wide shot) → return (wide shot → the visitor's eyes) → idle.
 * With reduced motion, a fade replaces the camera moves: fade-in → open, fade-out → idle.
 */
export type AccessPhase = "idle" | "scan" | "granted" | "wide" | "screen" | "boot" | "open" | "unzoom" | "return" | "fade-in" | "fade-out";

export type AccessState = {
  phase: AccessPhase;
  badge: AccessBadgeId | null;
  /** Seconds spent in this phase. */
  t: number;
  reduced: boolean;
};

/** How long each step lasts, in seconds (from the scan to the challenge: 5.6 s). */
export const ACCESS_TIMES = {
  scan: 1.2,
  granted: 0.8,
  wide: 1.3,
  screen: 1.5,
  boot: 0.8,
  unzoom: 1.0,
  return: 1.1,
  fade: 0.6,
} as const;

const DURATION: Partial<Record<AccessPhase, number>> = {
  scan: ACCESS_TIMES.scan,
  granted: ACCESS_TIMES.granted,
  wide: ACCESS_TIMES.wide,
  screen: ACCESS_TIMES.screen,
  boot: ACCESS_TIMES.boot,
  unzoom: ACCESS_TIMES.unzoom,
  return: ACCESS_TIMES.return,
  "fade-in": ACCESS_TIMES.fade,
  "fade-out": ACCESS_TIMES.fade,
};

const NEXT: Partial<Record<AccessPhase, AccessPhase>> = {
  scan: "granted",
  granted: "wide",
  wide: "screen",
  screen: "boot",
  boot: "open",
  unzoom: "return",
  return: "idle",
  "fade-in": "open",
  "fade-out": "idle",
};

const TOWARDS: readonly AccessPhase[] = ["scan", "granted", "wide", "screen", "boot", "fade-in"];
const BACK: readonly AccessPhase[] = ["unzoom", "return", "fade-out"];

export const idleAccess = (reduced: boolean): AccessState => ({ phase: "idle", badge: null, t: 0, reduced });

/** An animation is playing (on the way to the challenge or back): nothing else can be scanned meanwhile. */
export const accessBusy = (s: AccessState) => s.phase !== "idle" && s.phase !== "open";

/** A badge is scanned. Only from the reception at rest: never during an animation, nor while a challenge is open. */
export function accessScan(s: AccessState, id: string): AccessState {
  const badge = accessBadge(id);
  if (s.phase !== "idle" || !badge) return s;
  return { ...s, phase: s.reduced ? "fade-in" : "scan", badge: badge.id, t: 0 };
}

/** Time passes: the sequence moves on to its next step when this one is over. */
export function accessStep(s: AccessState, dt: number): AccessState {
  let { phase, t } = s;
  let length = DURATION[phase];
  if (length === undefined) return s;
  t += dt;
  while (length !== undefined && t >= length) {
    t -= length;
    phase = NEXT[phase] ?? "idle";
    length = DURATION[phase];
  }
  if (length === undefined) t = 0;
  return { ...s, phase, t, badge: phase === "idle" ? null : s.badge };
}

/** « Passer l’animation »: straight to the challenge, or, on the way back, straight to the reception. */
export function accessSkip(s: AccessState): AccessState {
  if (TOWARDS.includes(s.phase)) return { ...s, phase: "open", t: 0 };
  if (BACK.includes(s.phase)) return { ...s, phase: "idle", badge: null, t: 0 };
  return s;
}

/** « Retour à l’accueil », from the challenge's screen: the same path, in reverse. */
export function accessBack(s: AccessState): AccessState {
  if (s.phase !== "open") return s;
  return { ...s, phase: s.reduced ? "fade-out" : "unzoom", t: 0 };
}

const progress = (s: AccessState) => Math.min(1, s.t / (DURATION[s.phase] ?? 1));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** The three places the camera goes through: the visitor's eyes, the wide shot of the hall, the screen. */
export type AccessPose = "eye" | "wide" | "screen";

/** Where the camera is: between two poses, `k` of the way from the first (already eased). */
export function accessShot(s: AccessState): { from: AccessPose; to: AccessPose; k: number } {
  const k = easeInOut(progress(s));
  switch (s.phase) {
    case "wide":
      return { from: "eye", to: "wide", k };
    case "screen":
      return { from: "wide", to: "screen", k };
    case "boot":
    case "open":
      return { from: "screen", to: "screen", k: 1 };
    case "unzoom":
      return { from: "screen", to: "wide", k };
    case "return":
      return { from: "wide", to: "eye", k };
    // With reduced motion the view is cut in the dark, half-way through the fade.
    case "fade-in":
      return progress(s) < 0.5 ? { from: "eye", to: "eye", k: 0 } : { from: "screen", to: "screen", k: 1 };
    case "fade-out":
      return progress(s) < 0.5 ? { from: "screen", to: "screen", k: 1 } : { from: "eye", to: "eye", k: 0 };
    default:
      return { from: "eye", to: "eye", k: 0 };
  }
}

/** How dark the view is during a reduced-motion fade (0 to 1); 0 otherwise. */
export function accessFade(s: AccessState): number {
  if (s.phase !== "fade-in" && s.phase !== "fade-out") return 0;
  return 1 - Math.abs(2 * progress(s) - 1);
}

/** How much the receptionist's screen is lit in the badge's colour (0 to 1): it starts up as the camera arrives, and goes out as it leaves. */
export function accessScreenLight(s: AccessState): number {
  switch (s.phase) {
    case "boot":
      return progress(s);
    case "open":
      return 1;
    case "unzoom":
      return 1 - progress(s);
    case "fade-in":
      return progress(s) < 0.5 ? 0 : 1;
    case "fade-out":
      return progress(s) < 0.5 ? 1 : 0;
    default:
      return 0;
  }
}

/** How far the card `id` has gone from its holder to the reader (0 to 1). The other card stays where it is. */
export function accessCard(s: AccessState, id: AccessBadgeId): number {
  if (s.badge !== id) return 0;
  switch (s.phase) {
    case "scan":
      return easeInOut(Math.min(1, s.t / (ACCESS_TIMES.scan * 0.5)));
    case "return":
      return 1 - easeInOut(progress(s));
    case "fade-in":
      return progress(s) < 0.5 ? 0 : 1;
    case "fade-out":
      return progress(s) < 0.5 ? 1 : 0;
    case "idle":
      return 0;
    default:
      return 1;
  }
}

/** What the reader shows: a sweeping bar once the card is on it, then « granted » in the badge's colour. */
export function accessReader(s: AccessState): "sweep" | "granted" | null {
  if (s.phase === "scan") return s.t >= ACCESS_TIMES.scan * 0.5 ? "sweep" : null;
  if (s.phase === "granted" || s.phase === "wide") return "granted";
  return null;
}

type Point = { x: number; y: number; z: number };

/** A point `k` of the way along a curve from `a` to `b` that bends towards `c` (a quadratic Bézier). */
export function curve(a: Point, c: Point, b: Point, k: number): Point {
  if (k <= 0) return { ...a };
  if (k >= 1) return { ...b };
  const u = 1 - k;
  return {
    x: u * u * a.x + 2 * u * k * c.x + k * k * b.x,
    y: u * u * a.y + 2 * u * k * c.y + k * k * b.y,
    z: u * u * a.z + 2 * u * k * c.z + k * k * b.z,
  };
}
