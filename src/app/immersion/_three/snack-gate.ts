// « Un café, un en-cas, et au travail » : the start of the security room (museum only), as plain values.
//
// When the guard greets the visitor, he tells them to take a coffee and a snack at the coffee corner first. From
// then on, nothing else in the room can be used until they have drunk a coffee (from the machine, or the cup he
// brings) and eaten a snack: anything else they try answers with a friendly nudge back to the counter, and an
// arrow floats above each of the two until it is taken (snack-arrows.ts). Once both are taken, the challenges
// open and the guard sends the visitor off to them (his line « hack », guard-lines.json).
// The ways out stay open. Remembered for the visit only (in memory, nothing stored).

import type { Target } from "./world";

export type SnackGate = {
  /** `idle`: the guard has not said it yet; `closed`: waiting for the coffee and the snack; `open`: done. */
  phase: "idle" | "closed" | "open";
  coffee: boolean;
  snack: boolean;
};

export type GateItem = "coffee" | "snack";

export const newSnackGate = (): SnackGate => ({ phase: "idle", coffee: false, snack: false });

/** The guard has told the visitor to take a coffee and a snack first: the room waits for both (once per visit). */
export function closeGate(g: SnackGate): SnackGate {
  if (g.phase !== "idle") return g;
  return { ...g, phase: g.coffee && g.snack ? "open" : "closed" };
}

/** A coffee drunk or a snack eaten. `opened`: that was the last of the two, the challenges open now. */
export function takeGateItem(g: SnackGate, item: GateItem): { gate: SnackGate; opened: boolean } {
  if (g[item]) return { gate: g, opened: false };
  const next = { ...g, [item]: true };
  if (g.phase === "closed" && next.coffee && next.snack) return { gate: { ...next, phase: "open" }, opened: true };
  return { gate: next, opened: false };
}

/** What can still be used while the room waits: the coffee corner, what the guard hands over (and the ways out). */
const FREE = new Set(["decor-coffee", "decor-snacks", "guard-cup", "guard-glasses"]);

/** Is this object of the security room held back for now? Only its objects (`verrou`) are, never a way out. */
export const gateBlocks = (g: SnackGate, target: Target) => g.phase === "closed" && target.kind === "verrou" && !FREE.has(target.lock);

/** Which arrows float above the coffee corner now. */
export const gateArrows = (g: SnackGate) => ({ coffee: g.phase === "closed" && !g.coffee, snack: g.phase === "closed" && !g.snack });

/** What the nudge says: what is still missing. */
export type GateNote = "both" | "coffee" | "snack";
export const gateNote = (g: SnackGate): GateNote => (!g.coffee && !g.snack ? "both" : !g.coffee ? "coffee" : "snack");

/** What the visitor reads. French, with a non-breaking space before : ; ! ? */
export const GATE_NOTES: Record<GateNote, string> = {
  both: "Pas si vite ! D’abord un café et un en-cas au coin café : suivez les flèches.",
  coffee: "Il manque encore le café : suivez la flèche jusqu’à la machine.",
  snack: "Il manque encore un en-cas : suivez la flèche jusqu’au comptoir.",
};
