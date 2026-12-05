// The guard's ways across the security room when he leaves his usual round (to the coffee machine, to the
// visitor with a cup, back to his desk): a path around the furniture, as plain numbers (guard-path.test.ts).
//
// The floor is cut into squares of 25 cm. A square is free when a circle of the guard's size, with a little
// margin, standing on it touches no furniture (SOC_COLLIDERS) and no wall. The shortest way from square to
// square (A*, eight directions, never cutting a corner of furniture) is then straightened: each point is
// joined to the farthest one it can see in a straight line, so he walks in a few straight strokes instead of
// a staircase.

import { SOC_BOUNDS, SOC_COLLIDERS } from "./soc-layout";
import type { Box } from "./walker";

export type Point = { x: number; z: number };

/** The size of a square, in metres. */
const CELL = 0.25;
/** How far the centre of the guard keeps from furniture and walls: his radius (0.3) and a margin. */
export const CLEARANCE = 0.42;

const bounds = SOC_BOUNDS;
const COLS = Math.round((bounds.x1 - bounds.x0) / CELL);
const ROWS = Math.round((bounds.z1 - bounds.z0) / CELL);

const insideBox = (p: Point, box: Box, margin: number) =>
  p.x > box.x0 - margin && p.x < box.x1 + margin && p.z > box.z0 - margin && p.z < box.z1 + margin;

/** Can the guard stand here? */
export function standable(p: Point, obstacles: readonly Box[] = SOC_COLLIDERS): boolean {
  if (p.x < bounds.x0 + CLEARANCE || p.x > bounds.x1 - CLEARANCE || p.z < bounds.z0 + CLEARANCE || p.z > bounds.z1 - CLEARANCE) return false;
  return !obstacles.some((box) => insideBox(p, box, CLEARANCE));
}

/** Can he walk straight from `a` to `b`? (Checked every 5 cm.) */
export function clearLine(a: Point, b: Point, obstacles: readonly Box[] = SOC_COLLIDERS): boolean {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(1, Math.ceil(length / 0.05));
  for (let i = 0; i <= steps; i += 1) {
    const k = i / steps;
    if (!standable({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }, obstacles)) return false;
  }
  return true;
}

const cellOf = (p: Point) => ({
  c: Math.min(COLS - 1, Math.max(0, Math.floor((p.x - bounds.x0) / CELL))),
  r: Math.min(ROWS - 1, Math.max(0, Math.floor((p.z - bounds.z0) / CELL))),
});
const centreOf = (c: number, r: number): Point => ({ x: bounds.x0 + (c + 0.5) * CELL, z: bounds.z0 + (r + 0.5) * CELL });

/** The free spot nearest to `p` (itself when it is free). */
export function nearestStandable(p: Point, obstacles: readonly Box[] = SOC_COLLIDERS): Point {
  if (standable(p, obstacles)) return p;
  const { c, r } = cellOf(p);
  let best: Point | null = null;
  let bestDistance = Infinity;
  for (let ring = 1; ring < Math.max(COLS, ROWS); ring += 1) {
    for (let dc = -ring; dc <= ring; dc += 1) {
      for (let dr = -ring; dr <= ring; dr += 1) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== ring) continue;
        const q = centreOf(c + dc, r + dr);
        if (c + dc < 0 || c + dc >= COLS || r + dr < 0 || r + dr >= ROWS || !standable(q, obstacles)) continue;
        const distance = Math.hypot(q.x - p.x, q.z - p.z);
        if (distance < bestDistance) {
          best = q;
          bestDistance = distance;
        }
      }
    }
    // A ring further out can only be further away than one ring's width more.
    if (best && bestDistance < (ring - 1) * CELL) break;
  }
  return best ?? p;
}

const DIRECTIONS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
] as const;

/**
 * The way from `from` to `to`, as the points where he turns: the first is `from`, the last is `to` (or the
 * free spot nearest to it, when `to` stands in furniture). Empty when there is no way at all.
 */
export function findPath(from: Point, to: Point, obstacles: readonly Box[] = SOC_COLLIDERS): Point[] {
  const goal = nearestStandable(to, obstacles);
  const start = standable(from, obstacles) ? from : nearestStandable(from, obstacles);
  const lead = start === from ? [from] : [from, start];
  if (clearLine(start, goal, obstacles)) return [...lead, goal];

  const free = new Uint8Array(COLS * ROWS);
  for (let r = 0; r < ROWS; r += 1) for (let c = 0; c < COLS; c += 1) free[r * COLS + c] = standable(centreOf(c, r), obstacles) ? 1 : 0;
  const s = cellOf(start);
  const g = cellOf(goal);
  const startIndex = s.r * COLS + s.c;
  const goalIndex = g.r * COLS + g.c;
  free[startIndex] = 1;
  free[goalIndex] = 1;

  const cost = new Float64Array(COLS * ROWS).fill(Infinity);
  const came = new Int32Array(COLS * ROWS).fill(-1);
  const closed = new Uint8Array(COLS * ROWS);
  const open: number[] = [startIndex];
  const guess = (i: number) => Math.hypot((i % COLS) - g.c, Math.floor(i / COLS) - g.r);
  const score = new Float64Array(COLS * ROWS).fill(Infinity);
  cost[startIndex] = 0;
  score[startIndex] = guess(startIndex);

  while (open.length) {
    // The open square with the lowest score (the grid is small: a plain search is fast enough).
    let best = 0;
    for (let i = 1; i < open.length; i += 1) if (score[open[i]] < score[open[best]]) best = i;
    const at = open[best];
    open.splice(best, 1);
    if (at === goalIndex) break;
    if (closed[at]) continue;
    closed[at] = 1;
    const c = at % COLS;
    const r = Math.floor(at / COLS);
    for (const [dc, dr, step] of DIRECTIONS) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
      const next = nr * COLS + nc;
      if (!free[next] || closed[next]) continue;
      // Diagonally only when both squares beside the step are free: never across a corner.
      if (dc !== 0 && dr !== 0 && (!free[r * COLS + nc] || !free[nr * COLS + c])) continue;
      const through = cost[at] + step;
      if (through >= cost[next]) continue;
      cost[next] = through;
      came[next] = at;
      score[next] = through + guess(next);
      open.push(next);
    }
  }
  if (came[goalIndex] === -1) return [];

  // The squares from the start to the goal, then only the turning points that are needed.
  const squares: Point[] = [];
  for (let i = goalIndex; i !== -1 && i !== startIndex; i = came[i]) squares.push(centreOf(i % COLS, Math.floor(i / COLS)));
  squares.reverse();
  const way: Point[] = [start, ...squares.slice(0, -1), goal];
  const straight: Point[] = [way[0]];
  let i = 0;
  while (i < way.length - 1) {
    let j = way.length - 1;
    while (j > i + 1 && !clearLine(way[i], way[j], obstacles)) j -= 1;
    straight.push(way[j]);
    i = j;
  }
  return start === from ? straight : [from, ...straight];
}

/** The length of a way, in metres. */
export const pathLength = (way: readonly Point[]) =>
  way.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - way[i].x, p.z - way[i].z), 0);

/** The point `s` metres along a way, and the direction of the way there (yaw 0 = +z). */
export function pathAt(way: readonly Point[], s: number): Point & { heading: number } {
  let rest = Math.max(0, s);
  let heading = 0;
  for (let i = 1; i < way.length; i += 1) {
    const from = way[i - 1];
    const to = way[i];
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    // A step of no length has no direction: the one before it holds.
    if (length > 1e-6) heading = Math.atan2(to.x - from.x, to.z - from.z);
    if (rest <= length || i === way.length - 1) {
      const k = length > 0 ? Math.min(1, rest / length) : 1;
      return { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k, heading };
    }
    rest -= length;
  }
  const last = way[way.length - 1] ?? { x: 0, z: 0 };
  return { ...last, heading };
}
