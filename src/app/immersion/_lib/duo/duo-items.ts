// « Le Mur à deux »: what falls (the photos of broken cases, the bonuses, L'Effaceur's erasers) and L'Effaceur
// itself. Everything here is a function of the match clock and the merged facts, so both PCs see the same items
// at the same place without sending them: only who caught what travels (`c` facts).

import type { Rect } from "../../../(app)/mur/_lib/physics";
import { EFFACEUR, FALL_SPEED, FIELD, MEMORY, POWERS, WIDE_SECONDS, hash01, type Power } from "../../../(app)/mur/_lib/wall";
import type { Tally } from "./duo-rules";

export type Item = Rect & { id: string; kind: "photo" | "eraser" | Power; brick: string };

/** A broken brick, with where it stood (the layout). */
export type BrokenAt = { brick: string; t: number; rect: Rect };

/** When each item has fallen out of the field (ms after it began to fall). */
const PHOTO_FALL = ((FIELD.h + MEMORY.size) / MEMORY.fall) * 1000;
const POWER_FALL = (FIELD.h / FALL_SPEED) * 1000;

/** The photos and bonuses falling now: each from its brick, from the moment it broke, unless caught. */
export function itemsAt(broken: readonly BrokenAt[], caught: ReadonlySet<string>, now: number, still: boolean): Item[] {
  const out: Item[] = [];
  for (const b of broken) {
    const age = (now - b.t) / 1000;
    if (age < 0) continue;
    const power = POWERS[b.brick];
    const id = `${power ? "power" : "photo"}:${b.brick}`;
    if (caught.has(id)) continue;
    const cx = b.rect.x + b.rect.w / 2;
    if (power) {
      const y = b.rect.y + FALL_SPEED * age;
      if (y < FIELD.h) out.push({ id, kind: power, brick: b.brick, x: cx - 30, y, w: 60, h: 20 });
      continue;
    }
    const x0 = cx - MEMORY.size / 2;
    const y = b.rect.y + b.rect.h / 2 - MEMORY.size / 2 + MEMORY.fall * age;
    if (y > FIELD.h) continue;
    const sway = still ? 0 : Math.sin(age * MEMORY.rate + hash01(b.brick) * 2 * Math.PI) * MEMORY.sway;
    out.push({ id, kind: "photo", brick: b.brick, x: Math.min(FIELD.w - MEMORY.size, Math.max(0, x0 + sway)), y, w: MEMORY.size, h: MEMORY.size });
  }
  return out;
}

/** The items a paddle touches. */
export function catchable(items: readonly Item[], paddle: Rect): Item[] {
  return items.filter((i) => i.x < paddle.x + paddle.w && paddle.x < i.x + i.w && i.y < paddle.y + paddle.h && paddle.y < i.y + i.h);
}

/**
 * When L'Effaceur comes: once the wall is empty and the last photo or bonus has fallen out of the field (caught
 * or not: the same moment on both PCs), plus a second. Null while the wall still stands.
 */
export function effaceurStart(t: Tally, broken: readonly BrokenAt[]): number | null {
  if (t.wallDoneAt === null) return null;
  const last = broken.reduce((end, b) => Math.max(end, b.t + (POWERS[b.brick] ? POWER_FALL : PHOTO_FALL)), t.wallDoneAt);
  return Math.ceil(last) + 1000;
}

/** L'Effaceur's place at match time `now`: the solo wall's sweep and bob, from its arrival. */
export function bossAt(start: number, now: number): Rect {
  const s = Math.max(0, now - start) / 1000;
  return {
    x: FIELD.w / 2 - EFFACEUR.w / 2 + Math.sin(s * 0.7) * (FIELD.w / 2 - EFFACEUR.w / 2 - 20),
    y: EFFACEUR.y - EFFACEUR.h / 2 + Math.sin(s * 1.9) * 8,
    w: EFFACEUR.w,
    h: EFFACEUR.h,
  };
}

/**
 * The bricks L'Effaceur has brought back as fog and that are still standing at `now`. One comes back every
 * `fogEvery` seconds (slow: `fogEverySlow`), at most `fogMax` at once, chosen in the solo wall's fixed order;
 * a fog is gone at the first hit after it came back. `hits`: each brick's hit times (merged facts).
 */
export function fogsAt(start: number, now: number, slow: boolean, bricks: readonly string[], hits: ReadonlyMap<string, readonly number[]>): Set<string> {
  const every = (slow ? EFFACEUR.fogEverySlow : EFFACEUR.fogEvery) * 1000;
  const back = new Map<string, number>();
  const standing = (id: string, at: number) => {
    const since = back.get(id);
    return since !== undefined && !(hits.get(id) ?? []).some((h) => h >= since && h <= at);
  };
  let fogs = 0;
  for (let k = 1; start + k * every <= now; k += 1) {
    const at = start + k * every;
    const alive = bricks.filter((id) => standing(id, at));
    const dead = bricks.filter((id) => !standing(id, at));
    if (alive.length >= EFFACEUR.fogMax || dead.length === 0) continue;
    const pick = dead.reduce((best, id) => (hash01(`${id}:${fogs}`) < hash01(`${best}:${fogs}`) ? id : best));
    fogs += 1;
    back.set(pick, at);
  }
  return new Set(bricks.filter((id) => standing(id, now)));
}

/** L'Effaceur's erasers falling at `now`: one every `eraserEvery` seconds from under it, unless caught. */
export function erasersAt(start: number, now: number, slow: boolean, caught: ReadonlySet<string>): Item[] {
  const every = (slow ? EFFACEUR.eraserEverySlow : EFFACEUR.eraserEvery) * 1000;
  const out: Item[] = [];
  for (let k = 1; start + k * every <= now; k += 1) {
    const id = `eraser:${k}`;
    if (caught.has(id)) continue;
    const from = start + k * every;
    const boss = bossAt(start, from);
    const y = boss.y + boss.h + (EFFACEUR.eraserFall * (now - from)) / 1000;
    if (y < FIELD.h) out.push({ id, kind: "eraser", brick: "", x: boss.x + boss.w / 2 - 12, y, w: 24, h: 16 });
  }
  return out;
}

/** How wide a player's paddle is at `now`: « Vue large » (15 s) and the erasers (shrink) they caught. */
export function paddleWidth(base: number, seat: number, caught: ReadonlyMap<string, { t: number; seat: number }>, now: number): number {
  let wide = false;
  let small = false;
  for (const [item, c] of caught) {
    if (c.seat !== seat || c.t > now) continue;
    if (item.startsWith("power:") && POWERS[item.slice("power:".length)] === "large" && now - c.t < WIDE_SECONDS * 1000) wide = true;
    if (item.startsWith("eraser:") && now - c.t < EFFACEUR.shrink * 1000) small = true;
  }
  return Math.round(base * (wide ? 1.6 : 1) * (small ? EFFACEUR.shrinkTo : 1));
}
