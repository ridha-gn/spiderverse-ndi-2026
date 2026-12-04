// The croupier of « La Table du Temps »: the AI that chooses which card to deal.
//
// It learns, for each kind of card (a room × real or imagined), how often this visitor gets it wrong,
// and deals more of what makes them hesitate, so the game teaches where teaching is needed.
// The method is a "multi-armed bandit" with Thompson sampling: the name comes from rows of slot
// machines (« bandits manchots »), each arm being a machine whose payout is unknown. Here an arm is a
// kind of card, and its "payout" is the chance that the visitor learns something (gets it wrong).
//
// Everything is plain arithmetic in the visitor's browser: no model to download, no data sent anywhere.
// Randomness comes from a seeded generator (rng.ts), so the tests are exact.

import type { Rng } from "../rng";

export type Kind = "reel" | "futur";
/** An arm: one kind of card, e.g. "sante:futur". */
export type ArmId = `${string}:${Kind}`;
/** What the croupier knows of one arm: how many cards of that kind the visitor got right and wrong. */
export type ArmRecord = { right: number; wrong: number };
export type Memory = Readonly<Record<string, ArmRecord>>;

export const armOf = (card: { room: string; kind: Kind }): ArmId => `${card.room}:${card.kind}`;

const record = (memory: Memory, arm: string): ArmRecord => memory[arm] ?? { right: 0, wrong: 0 };

/** The croupier's estimate of the chance the visitor gets this kind of card wrong (mean of Beta(1 + wrong, 1 + right)). */
export function errorEstimate(memory: Memory, arm: string): number {
  const { right, wrong } = record(memory, arm);
  return (1 + wrong) / (2 + right + wrong);
}

/** How many cards of this kind the croupier has seen the visitor play. */
export const seen = (memory: Memory, arm: string): number => record(memory, arm).right + record(memory, arm).wrong;

/** The memory after one more card of this arm. */
export function learn(memory: Memory, arm: string, right: boolean): Memory {
  const before = record(memory, arm);
  return { ...memory, [arm]: right ? { ...before, right: before.right + 1 } : { ...before, wrong: before.wrong + 1 } };
}

// ---- Sampling ---------------------------------------------------------------------------------------

/** A standard normal number (Box–Muller). */
function normal(rng: Rng): number {
  const u = Math.max(rng(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/** A Gamma(shape, 1) number (Marsaglia and Tsang), shape ≥ 1 here since every count starts at 1. */
function gamma(rng: Rng, shape: number): number {
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    const x = normal(rng);
    const v = (1 + c * x) ** 3;
    if (v <= 0) continue;
    const u = rng();
    if (Math.log(Math.max(u, 1e-12)) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
  }
}

/** A Beta(a, b) number: one plausible value of the visitor's error rate, given what was seen. */
export function betaSample(rng: Rng, a: number, b: number): number {
  const x = gamma(rng, a);
  const y = gamma(rng, b);
  return x / (x + y);
}

// ---- Choosing the next card ----------------------------------------------------------------------

export type Card = { id: string; room: string; kind: Kind };
export type Mode = "ia" | "hasard";

export type Choice = {
  card: Card;
  arm: ArmId;
  mode: Mode;
  /** The croupier's estimate of the error rate on that arm when it chose, and how many cards it had seen there. */
  estimate: number;
  seen: number;
};

/**
 * The next card. In « ia » mode: one plausible error rate is drawn for each arm that still has cards to
 * deal (Thompson sampling) and the highest wins, so arms the visitor gets wrong come back more often
 * and arms little seen still get tried. Inside the arm, a card the visitor has not collected yet comes
 * first, then one not dealt recently (`recent`), then one the visitor's level prefers (`prefer`, levels.ts): each
 * of these only narrows the choice when it leaves a card. In « hasard » mode (the comparison the visitor can switch
 * to): any card, uniformly.
 */
export function chooseCard(
  deck: readonly Card[],
  memory: Memory,
  options: { rng: Rng; mode: Mode; exclude: readonly string[]; collected: readonly string[]; recent?: readonly string[]; prefer?: (card: Card) => boolean },
): Choice | null {
  const { rng, mode, exclude, collected, recent = [], prefer } = options;
  const left = deck.filter((card) => !exclude.includes(card.id));
  if (left.length === 0) return null;

  let pool = left;
  if (mode === "ia") {
    const arms = [...new Set(left.map(armOf))];
    let best = arms[0];
    let bestDraw = -1;
    for (const arm of arms) {
      const { right, wrong } = record(memory, arm);
      const draw = betaSample(rng, 1 + wrong, 1 + right);
      if (draw > bestDraw) {
        best = arm;
        bestDraw = draw;
      }
    }
    pool = left.filter((card) => armOf(card) === best);
    const narrow = (keep: (card: Card) => boolean) => {
      const kept = pool.filter(keep);
      if (kept.length > 0) pool = kept;
    };
    narrow((card) => !collected.includes(card.id));
    narrow((card) => !recent.includes(card.id));
    if (prefer) narrow(prefer);
  }
  const card = pool[Math.floor(rng() * pool.length)];
  const arm = armOf(card);
  return { card, arm, mode, estimate: errorEstimate(memory, arm), seen: seen(memory, arm) };
}

/** Why this card, in plain French, shown once the card is turned over (before, it would give the answer away). */
export function explain(choice: Choice, roomName: string): string {
  const what = `${choice.card.kind === "reel" ? "un fait réel" : "un souvenir du futur"} de la ${roomName}`;
  if (choice.mode === "hasard") return `Mode hasard : cette carte a été tirée au sort, sans tenir compte de votre jeu. C’était ${what}.`;
  const percent = Math.round(choice.estimate * 100);
  if (choice.seen < 2) {
    return `Je connais encore mal votre flair sur ce genre de carte (${what}) : je teste, pour apprendre où vous hésitez.`;
  }
  if (choice.estimate >= 0.4) {
    return `Sur ce genre de carte (${what}), vous vous trompez souvent : j’estimais le risque à ${percent} % après ${choice.seen} cartes. Je vous en sers davantage pour que vous progressiez.`;
  }
  return `Vous êtes à l’aise avec ce genre de carte (${what}) : je n’estimais le risque d’erreur qu’à ${percent} %. Je vérifie de temps en temps que cela dure.`;
}
