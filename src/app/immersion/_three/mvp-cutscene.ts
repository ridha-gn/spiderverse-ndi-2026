// The MVP cutscene: the first time the visitor enters the Archives Oubliées (the end of the UV maze), the
// hand brings the badge up before the eyes, a band of light sweeps across the card and leaves it gold, a few
// sparkles shine, and the hand lowers it again: the visitor now wears the gold MVP card. About 4.5 s; with
// `prefers-reduced-motion`, the worn card only fades to gold in 0.6 s.
//
// The timeline is a plain function of time (tested in mvp-cutscene.test.ts); the engine draws it.

export const MVP_SECONDS = 4.5;
export const MVP_REDUCED_SECONDS = 0.6;

export type MvpFrame = {
  /** 0: the badge where it hangs; 1: held up before the eyes. */
  lift: number;
  /** Where the band of light is across the card (0: left edge, 1: right edge), null when there is none. */
  sweep: number | null;
  /** How much of the card is gold, from left to right (0 to 1). */
  gold: number;
  /** How bright the sparkles are (0: none). */
  sparkle: number;
  done: boolean;
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};

const LIFT_UP = 0.8;
const SWEEP_FROM = 1.0;
const SWEEP_TO = 2.6;
const SPARKLE_FROM = 1.6;
const SPARKLE_TO = 3.2;
const LOWER_FROM = 3.7;

export function mvpFrame(time: number, reduced: boolean): MvpFrame {
  const t = Math.max(0, time);
  if (reduced) {
    const done = t >= MVP_REDUCED_SECONDS;
    return { lift: 0, sweep: null, gold: done ? 1 : clamp01(t / MVP_REDUCED_SECONDS), sparkle: 0, done };
  }
  if (t >= MVP_SECONDS) return { lift: 0, sweep: null, gold: 1, sparkle: 0, done: true };
  const lift = t < LOWER_FROM ? smooth(t / LIFT_UP) : 1 - smooth((t - LOWER_FROM) / (MVP_SECONDS - LOWER_FROM));
  const sweeping = t >= SWEEP_FROM && t <= SWEEP_TO;
  const sweep = sweeping ? -0.2 + (1.4 * (t - SWEEP_FROM)) / (SWEEP_TO - SWEEP_FROM) : null;
  const gold = t < SWEEP_FROM ? 0 : sweep === null ? 1 : clamp01(sweep);
  const sparkle = t > SPARKLE_FROM && t < SPARKLE_TO ? Math.sin((Math.PI * (t - SPARKLE_FROM)) / (SPARKLE_TO - SPARKLE_FROM)) : 0;
  return { lift, sweep, gold, sparkle, done: false };
}
