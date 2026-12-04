// What makes the security room feel alive on the game's page, as plain numbers (room-life.test.ts):
// - the servers' hum, loud by the racks and low across the room, coming from their side;
// - the coffee machine: E brews a cup, E again drinks it, and the energy it gives makes the player walk faster
//   for about a minute. As many cups as you like; the energy never goes past the top.
// - the snacks beside it (3D museum only): each one fills the health bar to the top, and while it lasts the
//   slide (Ctrl or C while running) goes up to three times further. As many as you like.

const NB = " ";

/** Where the racks stand in the room (soc-layout.ts: east wall, x 8.6–10, z -9.6 to -6.9). */
export const RACKS = { x: 9.3, z: -8.25 } as const;

const QUIETEST = 0.05;
const FALLOFF = 2.5; // metres: how fast the hum fades with distance

/** How loud the hum is (0–1) and where it comes from (-1 left … 1 right) for a player at x, z looking along yaw. */
export function humMix(listener: { x: number; z: number; yaw: number }, source: { x: number; z: number } = RACKS): { gain: number; pan: number } {
  const dx = source.x - listener.x;
  const dz = source.z - listener.z;
  const distance = Math.hypot(dx, dz);
  const gain = QUIETEST + (1 - QUIETEST) / (1 + Math.max(0, distance - 1) / FALLOFF);
  if (distance < 0.01) return { gain, pan: 0 };
  // Yaw 0 looks towards -z, and the player's right is then (cos yaw, -sin yaw) (walker.ts).
  const pan = (dx * Math.cos(listener.yaw) - dz * Math.sin(listener.yaw)) / distance;
  return { gain, pan: Math.max(-1, Math.min(1, pan)) };
}

// ---- The coffee machine ----

export const BREW_SECONDS = 3;
export const ENERGY_MAX = 100;
export const ENERGY_PER_CUP = 45;
const DECAY_PER_SECOND = ENERGY_MAX / 75; // a full bar lasts 75 s, one cup a little over half a minute
const TOP_SPEED = 1.8;

export type Coffee = { phase: "idle" | "brewing" | "ready"; brewLeft: number; energy: number; cups: number };

export const newCoffee = (): Coffee => ({ phase: "idle", brewLeft: 0, energy: 0, cups: 0 });

/** E at the machine: starts a cup, or drinks the one that is ready. Nothing happens while it brews. */
export function pressCoffee(c: Coffee): Coffee {
  if (c.phase === "idle") return { ...c, phase: "brewing", brewLeft: BREW_SECONDS };
  if (c.phase === "ready") return { ...c, phase: "idle", energy: Math.min(ENERGY_MAX, c.energy + ENERGY_PER_CUP), cups: c.cups + 1 };
  return c;
}

/** Time passing: the cup brews, the energy wears off. */
export function tickCoffee(c: Coffee, dt: number): Coffee {
  const energy = Math.max(0, c.energy - DECAY_PER_SECOND * dt);
  if (c.phase !== "brewing") return energy === c.energy ? c : { ...c, energy };
  const brewLeft = c.brewLeft - dt;
  return brewLeft <= 0 ? { ...c, phase: "ready", brewLeft: 0, energy } : { ...c, brewLeft, energy };
}

/** Walking speed multiplier: 1 without coffee, up to 1.8 with a full bar. */
export const speedFactor = (energy: number) => 1 + (TOP_SPEED - 1) * Math.min(1, Math.max(0, energy) / ENERGY_MAX);

/** What E does at the machine, for the prompt « E — <verb> ». */
export function coffeePrompt(c: Coffee): { name: string; verb: string } {
  const name = "La machine à café";
  if (c.phase === "brewing") return { name, verb: "Café en cours…" };
  if (c.phase === "ready") return { name, verb: "Boire le café" };
  return { name, verb: "Préparer un café" };
}

const LINES = [
  `Un café, deux sucres. Vous voilà bien réveillé${NB}: vous marchez plus vite.`,
  `Deuxième café${NB}: les idées s’éclaircissent, les jambes suivent.`,
  `Troisième café… vos mains tremblent un peu.`,
  `Quatrième café. Vous entendez presque les ventilateurs réfléchir.`,
  `Encore un${NB}? Le serveur, lui, tourne à l’eau fraîche.`,
];

/** The line shown after the n-th cup (1 = the first). */
export const coffeeLine = (cups: number) => LINES[Math.min(LINES.length, Math.max(1, cups)) - 1];

// ---- The snacks, beside the coffee machine ----

export const HEALTH_MAX = 100;
const HEALTH_DECAY_PER_SECOND = HEALTH_MAX / 90; // a full bar lasts a minute and a half
/** How much further a slide goes with a full bar. */
export const REACH_MAX = 3;

export type Snacks = { health: number; eaten: number };

export const newSnacks = (): Snacks => ({ health: 0, eaten: 0 });

/** E at the snacks: one is eaten, and the health bar is full again. */
export const eatSnack = (s: Snacks): Snacks => ({ health: HEALTH_MAX, eaten: s.eaten + 1 });

/** Time passing: the health wears off. */
export function tickSnacks(s: Snacks, dt: number): Snacks {
  if (s.health <= 0) return s;
  return { ...s, health: Math.max(0, s.health - HEALTH_DECAY_PER_SECOND * dt) };
}

/** How far a slide reaches: 1 without a snack (the usual slide), up to REACH_MAX with a full bar. */
export const slideReach = (health: number) => 1 + (REACH_MAX - 1) * Math.min(1, Math.max(0, health) / HEALTH_MAX);

const SNACK_LINES = [
  `Un biscuit, et la forme revient d’un coup${NB}: vos glissades vont beaucoup plus loin.`,
  `Une barre de céréales. Prêt à glisser d’un bout à l’autre de la salle.`,
  `Un fruit, pour changer. La forme est au maximum.`,
  `Encore un en-cas${NB}? L’équipe de nuit n’en saura rien.`,
  `Les miettes sur le clavier, c’est la seule trace que vous laisserez ici.`,
];

/** The line shown after the n-th snack (1 = the first). */
export const snackLine = (eaten: number) => SNACK_LINES[Math.min(SNACK_LINES.length, Math.max(1, eaten)) - 1];

// ---- The CCTV wall: recorded views of the museum's other rooms, looping (not live) ----

/** Pictures taken in our own 3D museum (public/cyber-escape/cctv/, credited in CREDITS.md). */
export const CCTV_FEEDS = [
  { file: "/cyber-escape/cctv/accueil.jpg", label: "ACCUEIL" },
  { file: "/cyber-escape/cctv/rotonde.jpg", label: "ROTONDE" },
  { file: "/cyber-escape/cctv/espace.jpg", label: "SALLE ESPACE" },
  { file: "/cyber-escape/cctv/sante.jpg", label: "SALLE SANTÉ" },
  { file: "/cyber-escape/cctv/planete.jpg", label: "SALLE PLANÈTE" },
  { file: "/cyber-escape/cctv/numerique.jpg", label: "SALLE NUMÉRIQUE" },
  { file: "/cyber-escape/cctv/societe.jpg", label: "SALLE SOCIÉTÉ" },
  { file: "/cyber-escape/cctv/casino.jpg", label: "CASINO" },
  { file: "/cyber-escape/cctv/mur.jpg", label: "MUR DE L’OUBLI" },
] as const;

export const CCTV_SWITCH_SECONDS = 12;

/** What screen `tile` (0–8) shows at `time` seconds: all screens move on together, so they never show the same room. */
export const cctvFeed = (tile: number, time: number) =>
  CCTV_FEEDS[(tile + Math.floor(Math.max(0, time) / CCTV_SWITCH_SECONDS)) % CCTV_FEEDS.length];

/** How long the cross-fade from one room to the next lasts, at the end of each shot. */
export const CCTV_FADE_SECONDS = 1.2;

/**
 * What screen `tile` shows at `time`: its room, the next one, and how far the cross-fade between them has gone
 * (0 = only `feed`, 1 = only `next`). A soft dissolve, never a cut: cuts on nine screens at once read as a glitch.
 */
export function cctvShot(tile: number, time: number): { feed: (typeof CCTV_FEEDS)[number]; next: (typeof CCTV_FEEDS)[number]; mix: number } {
  const t = Math.max(0, time);
  const into = t % CCTV_SWITCH_SECONDS;
  const start = t - into;
  const fade = (into - (CCTV_SWITCH_SECONDS - CCTV_FADE_SECONDS)) / CCTV_FADE_SECONDS;
  const k = Math.min(1, Math.max(0, fade));
  return { feed: cctvFeed(tile, start), next: cctvFeed(tile, start + CCTV_SWITCH_SECONDS), mix: k * k * (3 - 2 * k) };
}

/** Where a camera's slow pan has got to (-1 … 1), like a camera on a motor; still with reduced motion. */
export const cctvPan = (tile: number, time: number, reduced: boolean) => (reduced ? 0 : Math.sin(time * 0.09 + tile * 1.3));

/** One line of the LED sign above the coffee counter: what to take, and what it does. */
export type CounterSignLine = { what: string; gives: string; does: string; colour: string };

/** The LED sign above the coffee counter: the coffee everywhere, the snacks in the 3D museum only (where they stand). */
export function counterSign(museum: boolean): CounterSignLine[] {
  const lines: CounterSignLine[] = [{ what: "CAFÉ", gives: "ÉNERGIE", does: "vous courez plus vite", colour: "#ffb347" }];
  if (museum) lines.push({ what: "EN-CAS", gives: "SANTÉ", does: "glissades plus longues", colour: "#3ee0c8" });
  return lines;
}
