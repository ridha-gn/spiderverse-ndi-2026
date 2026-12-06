import { describe, expect, it } from "vitest";
import { EXHIBITS, openRooms, type IconName } from "@/content/museum";
import {
  PIECES,
  TRAIL,
  YEARS,
  createTrail,
  drawEffaceur,
  drawHealth,
  drawMoon,
  drawPhoto,
  drawPiece,
  drawTimeScale,
  followBall,
  pieceFor,
  yearAt,
} from "./art";
import { BALL_R, EFFACEUR, FIELD, PADDLE_Y, TIME, createMur, yearY, type Effaceur } from "./wall";

/** A canvas that draws nothing but remembers every point it was asked to reach, and every text. */
function recorder() {
  const points: { x: number; y: number }[] = [];
  const texts: string[] = [];
  let matrix = { a: 1, d: 1, e: 0, f: 0 };
  const stack: (typeof matrix)[] = [];
  const at = (x: number, y: number) => points.push({ x: matrix.a * x + matrix.e, y: matrix.d * y + matrix.f });
  const gradient = { addColorStop: () => undefined };
  const handlers: Record<string, (...a: number[]) => unknown> = {
    moveTo: (x, y) => at(x, y),
    lineTo: (x, y) => at(x, y),
    quadraticCurveTo: (cx, cy, x, y) => (at(cx, cy), at(x, y)),
    bezierCurveTo: (c1x, c1y, c2x, c2y, x, y) => (at(c1x, c1y), at(c2x, c2y), at(x, y)),
    rect: (x, y, w, h) => (at(x, y), at(x + w, y + h)),
    roundRect: (x, y, w, h) => (at(x, y), at(x + w, y + h)),
    fillRect: (x, y, w, h) => (at(x, y), at(x + w, y + h)),
    strokeRect: (x, y, w, h) => (at(x, y), at(x + w, y + h)),
    arc: (x, y, r) => (at(x - r, y - r), at(x + r, y + r)),
    ellipse: (x, y, rx, ry) => (at(x - rx, y - ry), at(x + rx, y + ry)),
    translate: (x, y) => {
      matrix = { ...matrix, e: matrix.e + matrix.a * x, f: matrix.f + matrix.d * y };
    },
    scale: (sx, sy) => {
      matrix = { ...matrix, a: matrix.a * sx, d: matrix.d * sy };
    },
    save: () => stack.push(matrix),
    restore: () => {
      matrix = stack.pop() ?? matrix;
    },
  };
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get(target, key) {
      if (key in target) return target[key];
      if (typeof key === "string" && handlers[key]) return handlers[key];
      if (key === "fillText") return (value: string) => texts.push(value);
      if (key === "measureText") return (value: string) => ({ width: value.length * 7 });
      if (key === "createLinearGradient" || key === "createRadialGradient") return () => gradient;
      return () => undefined;
    },
    set(target, key, value) {
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, points, texts };
}

const ICONS = [...new Set(EXHIBITS.map((e) => e.icon))] as IconName[];

describe("the year that follows the ball", () => {
  it("follows the wall of years: 2006 at its foot, 2046 at its top, the year each brick stands at", () => {
    expect(yearAt(TIME.bottom)).toBe(YEARS.from);
    expect(yearAt(TIME.top)).toBe(YEARS.to);
    expect(YEARS).toEqual({ from: 2006, to: 2046 });
    for (const year of [2006, 2012, 2026, 2038, 2046]) expect(yearAt(yearY(year))).toBe(year);
  });

  it("goes up evenly in between, rounded to a whole year", () => {
    expect(yearAt((TIME.top + TIME.bottom) / 2)).toBe(2026);
    for (let y = TIME.bottom; y >= TIME.top; y -= 7) expect(Number.isInteger(yearAt(y))).toBe(true);
    // Higher on the screen, never an earlier year.
    for (let y = FIELD.h; y > 0; y -= 3) expect(yearAt(y - 3)).toBeGreaterThanOrEqual(yearAt(y));
  });

  it("stays 2006 below the wall (down to the paddle) and 2046 above it", () => {
    expect(yearAt(FIELD.h + 40)).toBe(2006);
    expect(yearAt(PADDLE_Y - BALL_R)).toBe(2006);
    expect(yearAt(BALL_R)).toBe(2046);
    expect(yearAt(-50)).toBe(2046);
  });

  it("leaves a year behind the ball as it travels, which fades, and the trail keeps a fixed length", () => {
    const trail = createTrail();
    for (let i = 0; i < 60; i += 1) followBall(trail, 400, 548 - i * 6, 1 / 60);
    expect(trail.points.length).toBe(TRAIL.points);
    expect(trail.marks.length).toBeGreaterThan(1);
    // Each mark carries the year of where it was dropped, the newest one the highest year.
    const years = trail.marks.map((m) => m.year);
    expect([...years].sort((a, b) => a - b)).toEqual(years);
    for (const m of trail.marks) expect(m.year).toBe(yearAt(m.y));
    // Spaced out so they can be read.
    for (let i = 1; i < trail.marks.length; i += 1) expect(Math.abs(trail.marks[i].y - trail.marks[i - 1].y)).toBeGreaterThanOrEqual(TRAIL.spacing - 7);
    // Standing still: the marks fade away.
    for (let i = 0; i < 60; i += 1) followBall(trail, 400, 188, 1 / 60);
    expect(trail.marks.length).toBe(0);
  });
});

describe("the bricks drawn as museum pieces", () => {
  it("gives every exhibit's drawing a piece, among the eight", () => {
    for (const icon of ICONS) expect(PIECES).toContain(pieceFor(icon));
    expect(new Set(ICONS.map(pieceFor)).size).toBe(PIECES.length);
  });

  it("draws each piece inside its brick, on a base as wide as the brick, so the hit box reads clearly", () => {
    const mur = createMur(
      EXHIBITS.filter((e) => openRooms().some((r) => r.slug === e.room)).map(({ id, room, kind, year }) => ({ id, room, kind, year })),
      openRooms().map((r) => r.slug),
      { slow: false },
    );
    for (const piece of PIECES) {
      for (const kind of ["reel", "futur"] as const) {
        const b = { ...mur.bricks[0], kind, left: 1 };
        const { ctx, points } = recorder();
        drawPiece(ctx, piece, b, { time: 1, flash: 0 });
        expect(points.length).toBeGreaterThan(8);
        for (const p of points) {
          expect(p.x).toBeGreaterThanOrEqual(b.x - 0.01);
          expect(p.x).toBeLessThanOrEqual(b.x + b.w + 0.01);
          expect(p.y).toBeGreaterThanOrEqual(b.y - 0.01);
          expect(p.y).toBeLessThanOrEqual(b.y + b.h + 0.01);
        }
        // Something reaches each side of the brick: its base or its outline.
        expect(Math.min(...points.map((p) => p.x))).toBeCloseTo(b.x, 0);
        expect(Math.max(...points.map((p) => p.x))).toBeCloseTo(b.x + b.w, 0);
      }
    }
  });

  it("keeps the wall's hit boxes as they were: drawing never moves or resizes a brick", () => {
    const specs = EXHIBITS.map(({ id, room, kind, year }) => ({ id, room, kind, year }));
    const mur = createMur(specs, openRooms().map((r) => r.slug), { slow: false });
    const before = mur.bricks.map(({ x, y, w, h }) => ({ x, y, w, h }));
    for (const b of mur.bricks) drawPiece(recorder().ctx, "fusee", b, { time: 0, flash: 0.5 });
    expect(mur.bricks.map(({ x, y, w, h }) => ({ x, y, w, h }))).toEqual(before);
    expect(before[0].h).toBe(TIME.brick);
  });
});

describe("the moon and the photo", () => {
  it("draws the moon within the ball's own circle", () => {
    const { ctx, points } = recorder();
    drawMoon(ctx, 100, 200, BALL_R);
    expect(points.length).toBeGreaterThan(4);
    for (const p of points) expect(Math.hypot(p.x - 100, p.y - 200)).toBeLessThanOrEqual(BALL_R * Math.SQRT2 + 0.01);
  });

  it("writes only the year on a real memory's photo, and labels an imagined one", () => {
    const real = recorder();
    drawPhoto(real.ctx, null, { x: 300, y: 200, size: 160 }, { year: 2015, futur: false }, 1);
    expect(real.texts).toEqual(["2015"]);
    const futur = recorder();
    drawPhoto(futur.ctx, null, { x: 300, y: 200, size: 160 }, { year: 2038, futur: true }, 1);
    expect(futur.texts).toEqual(["2038", "Souvenir du futur — imaginé"]);
  });
});

describe("the scale of years and L’Effaceur", () => {
  const boss = (over: Partial<Effaceur> = {}): Effaceur => ({
    x: 300,
    y: 12,
    w: EFFACEUR.w,
    h: EFFACEUR.h,
    alive: true,
    hp: 8,
    max: 8,
    t: 0,
    fog: 0,
    eraser: 0,
    hurt: 0,
    fogs: 0,
    ...over,
  });

  it("draws L’Effaceur inside its own box, however it wobbles", () => {
    for (const time of [0, 0.4, 1.3, 7.9]) {
      for (const hurt of [0, 0.2]) {
        const e = boss({ hurt, t: time });
        const { ctx, points } = recorder();
        drawEffaceur(ctx, e, { time, reduced: false });
        expect(points.length).toBeGreaterThan(10);
        const mx = e.w * 0.15;
        const my = e.h * 0.15;
        for (const pt of points) {
          expect(pt.x).toBeGreaterThanOrEqual(e.x - mx);
          expect(pt.x).toBeLessThanOrEqual(e.x + e.w + mx);
          expect(pt.y).toBeGreaterThanOrEqual(e.y - my);
          expect(pt.y).toBeLessThanOrEqual(e.y + e.h + my);
        }
      }
    }
  });

  it("writes the scale of years and the line of today", () => {
    const { ctx, texts } = recorder();
    drawTimeScale(ctx, { x: 22, size: 11 });
    for (const text of ["2006", "2016", "2026", "2036", "2046", "aujourd’hui", "↑ imaginé · réel ↓"]) expect(texts).toContain(text);
  });

  it("greys out a forgotten photo, and says so instead of its year", () => {
    const { ctx, texts } = recorder();
    drawPhoto(ctx, null, { x: 100, y: 100, size: 56 }, { year: 2015, futur: false, forgotten: true }, 1);
    expect(texts).toContain("oublié");
    expect(texts).not.toContain("2015");
  });

  it("shows L’Effaceur's strength as pips, the lost ones dark", () => {
    const { ctx, texts } = recorder();
    const arcs: number[][] = [];
    const counted = new Proxy(ctx, {
      get(target, key) {
        const value = (target as unknown as Record<string | symbol, unknown>)[key];
        if (key === "arc") return (...a: number[]) => (arcs.push(a), (value as (...a: number[]) => void)(...a));
        return value;
      },
    });
    drawHealth(counted, boss({ hp: 3 }), { x: 20, y: 20 });
    expect(texts).toContain("L’EFFACEUR");
    expect(arcs).toHaveLength(8);
  });
});
