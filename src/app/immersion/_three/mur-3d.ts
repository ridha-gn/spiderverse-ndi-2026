// « Le Mur de l'Oubli » in the 3D visit (docs/MUSEUM_SPEC.md §14.1): a large museum screen on the far
// wall of its room in the « Galerie haute ». The game itself is arcade-game.ts (on the rules of the
// /mur page); the picture is drawn by mur-screen.ts on a canvas, shown here on the screen, with its
// light on the brick wall behind it and on the floor in front of it.

import * as THREE from "three";
import { currentPrefs } from "../../(app)/mur/_lib/prefs";
import { lastBrickNear, type BrickSpec, type Input } from "../../(app)/mur/_lib/wall";
import { DuoMatch, wallsFrom, type DuoEvent, type DuoLink, type DuoRole, type DuoView } from "../_lib/duo/duo-match";
import { duoWall, type DuoHeader } from "../_lib/duo/duo-rules";
import {
  advanceGame,
  arcadeState,
  createGame,
  leave,
  press,
  setPaused,
  wake,
  type ArcadeEvent,
  type ArcadeState,
  type Game,
  type Level,
} from "./arcade-game";
import { CANVAS, FIELD_RECT, createPainter, type Exhibit } from "./mur-screen";
import { glowTexture } from "./textures";

export type { ArcadeEvent, ArcadeState, Exhibit, Level };

/** The screen in metres: 16:9, 10 m wide on the far wall of its hall, its lower edge `base` above the floor. */
export const SCREEN = { w: 10, h: 5.625, base: 0.3 } as const;
/** How far from the screen the player stands to play: the whole screen in view, looking up a little. */
export const STAND = 7.7;
/** Metres per pixel of the picture. */
const PX = SCREEN.w / CANVAS.w;

/** From the game field (units, y downwards) to the wall (metres, centred on x = 0, y upwards), and back. */
export const toWallX = (x: number) => (FIELD_RECT.x + x * FIELD_RECT.s - CANVAS.w / 2) * PX;
export const toWallY = (y: number) => SCREEN.base + (CANVAS.h - (FIELD_RECT.y + y * FIELD_RECT.s)) * PX;
export const toFieldX = (x: number) => (x / PX + CANVAS.w / 2 - FIELD_RECT.x) / FIELD_RECT.s;

/**
 * The vertical field of view, in degrees, that shows the whole screen from `distance` metres away on a
 * display `aspect` wide (width / height), with a little room around it for the buttons: a phone held
 * upright needs a wide lens.
 */
export function fieldFov(distance: number, aspect: number): number {
  const high = 2 * Math.atan((SCREEN.h * 0.62) / distance);
  const wide = 2 * Math.atan((SCREEN.w * 0.53) / distance / Math.max(0.3, aspect));
  return THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(Math.max(high, wide)), 40, 110);
}

export type Arcade = {
  group: THREE.Group;
  /** The screen's surface (z), and where the player stands to see all of it. */
  planeZ: number;
  standZ: number;
  centre: THREE.Vector3;
  /** The visitor takes the console. */
  start(slow: boolean): void;
  /** Space, a click, a tap: launch, go on, play again. */
  press(): ArcadeEvent[];
  /** The visitor walks away from the screen. */
  leave(): void;
  setPaused(paused: boolean): void;
  paused(): boolean;
  /** One frame of play. */
  step(dt: number, input: Input): ArcadeEvent[];
  state(): ArcadeState;
  /** The picture: every frame while the screen is awake, a few times a second asleep. */
  tick(time: number, dt: number): void;
  /** Test hook: the game itself. */
  game(): Game;
  /**
   * « Le Mur à deux » takes the screen: a match as host (inviting), guest (having accepted) or watcher. While it
   * is on, `press`, `step`, `setPaused`, `state` and the picture are the match's; the solo game waits.
   */
  startDuo(link: DuoLink, header: DuoHeader, role: DuoRole, slow: boolean): DuoMatch;
  /** The match leaves the screen (the solo game is as it was). */
  stopDuo(): void;
  duo(): DuoMatch | null;
};

/** What the page is told of a match: the solo game's fields, read from the match, and who plays. */
export function duoArcadeState(m: DuoView, levels: number, album: number): ArcadeState {
  const t = m.tally;
  const players = [...m.paddles].sort((a, b) => a.seat - b.seat).map((p) => p.name);
  return {
    screen: m.screen === "compte" ? "compte" : m.screen === "jeu" || m.screen === "pause" ? "jeu" : m.screen === "resultats" || m.screen === "fini" ? "resultats" : "accueil",
    paused: m.screen === "pause",
    score: t.score,
    lives: t.lives,
    level: t.cleared.length,
    levels,
    cleared: t.cleared,
    combo: 0,
    waiting: false,
    album,
    boss: m.boss ? { hp: m.boss.hp, max: m.boss.max } : null,
    duo: {
      screen: m.screen,
      role: m.role,
      partner: m.partner?.name ?? players.join(" et "),
      players,
      quiet: m.partner?.quiet ?? false,
      gone: m.partner?.gone ?? false,
      pausedBy: m.pausedBy,
      droppedMe: m.droppedMe,
    },
  };
}

export type ArcadeOptions = { reducedMotion: boolean; touch: boolean; highQuality: boolean };

export function buildArcade(
  specs: readonly BrickSpec[],
  levels: readonly Level[],
  exhibits: ReadonlyMap<string, Exhibit>,
  planeZ: number,
  options: ArcadeOptions,
): Arcade {
  const group = new THREE.Group();
  const game = createGame(specs, levels, false, options.reducedMotion);
  const rooms = levels.filter((l) => !l.boss).map((l) => l.room);
  const walls = wallsFrom((slow) => duoWall(specs, rooms, slow));
  let match: DuoMatch | null = null;
  const centreY = SCREEN.base + SCREEN.h / 2;
  const centre = new THREE.Vector3(0, centreY, planeZ);

  // The picture, drawn smaller on phones (the screen is far from the eye anyway).
  const scale = options.highQuality ? 1 : 0.75;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(CANVAS.w * scale);
  canvas.height = Math.round(CANVAS.h * scale);
  const ctx = canvas.getContext("2d");
  const painter = ctx ? createPainter(ctx, scale, exhibits, options.reducedMotion) : null;
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.generateMipmaps = false;
  picture.minFilter = THREE.LinearFilter;
  picture.anisotropy = 4;

  // The screen: thin black bezel, a brushed-metal edge, the picture, and a faint sheen on the glass.
  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(SCREEN.w + 0.14, SCREEN.h + 0.14, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x8a8f9a, roughness: 0.35, metalness: 0.9 }),
  );
  edge.position.set(0, centreY, planeZ - 0.02);
  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(SCREEN.w + 0.1, SCREEN.h + 0.1, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x07080c, roughness: 0.25, metalness: 0.5 }),
  );
  bezel.position.set(0, centreY, planeZ);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: picture, toneMapped: false }));
  screen.position.set(0, centreY, planeZ + 0.037);
  group.add(edge, bezel, screen);
  const sheenCanvas = document.createElement("canvas");
  sheenCanvas.width = 256;
  sheenCanvas.height = 144;
  const sheenCtx = sheenCanvas.getContext("2d");
  if (sheenCtx) {
    const g = sheenCtx.createLinearGradient(0, 0, 256, 144);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.42, "rgba(255,255,255,0)");
    g.addColorStop(0.5, "rgba(255,255,255,1)");
    g.addColorStop(0.62, "rgba(255,255,255,0)");
    sheenCtx.fillStyle = g;
    sheenCtx.fillRect(0, 0, 256, 144);
  }
  const sheen = new THREE.Mesh(
    new THREE.PlaneGeometry(SCREEN.w, SCREEN.h),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(sheenCanvas),
      transparent: true,
      opacity: 0.05,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  sheen.position.set(0, centreY, planeZ + 0.04);
  group.add(sheen);

  // Its light: a halo on the bricks behind it, a reflection on the floor in front, and a light on the room.
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(SCREEN.w + 2.4, SCREEN.h + 1.8),
    new THREE.MeshBasicMaterial({
      map: glowTexture("130,150,255"),
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  halo.position.set(0, centreY, planeZ - 0.035);
  group.add(halo);
  const floorGeometry = new THREE.PlaneGeometry(SCREEN.w, 4);
  // Mirrored: the bottom of the picture lies against the wall; the reflection fades away from it.
  const uv = floorGeometry.getAttribute("uv");
  const fade: number[] = [];
  for (let i = 0; i < uv.count; i += 1) {
    uv.setY(i, 1 - uv.getY(i));
    const near = uv.getY(i) < 0.5 ? 1 : 0;
    fade.push(near, near, near);
  }
  floorGeometry.setAttribute("color", new THREE.Float32BufferAttribute(fade, 3));
  const reflection = new THREE.Mesh(
    floorGeometry,
    new THREE.MeshBasicMaterial({
      map: picture,
      vertexColors: true,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  reflection.rotation.x = -Math.PI / 2;
  reflection.position.set(0, 0.006, planeZ + 2.05);
  group.add(reflection);
  const light = new THREE.PointLight(0x9aa8ff, 3, 15, 1.6);
  light.position.set(0, centreY, planeZ + 2.6);
  group.add(light);

  let flash = 0;
  let since = 1;
  /** Slow motion for a room's last case, as on /mur: 1.2 s at most per case, then a 0.5 s rest. */
  const slowmo = { on: false, used: 0, rest: 0, spentAt: -1 };
  const feedDuo = (events: DuoEvent[]): ArcadeEvent[] => {
    if (match) painter?.feedDuo(events, match.view());
    for (const e of events) if (e.type === "casse" || e.type === "combo" || e.type === "rangee") flash = Math.min(1, flash + 0.35);
    return events.map((event) => ({ type: "duo", event }));
  };
  const feed = (events: ArcadeEvent[]) => {
    painter?.feed(events, game);
    for (const e of events) if (e.type === "casse" || e.type === "combo" || e.type === "salle-libre") flash = Math.min(1, flash + 0.35);
    return events;
  };

  return {
    group,
    planeZ,
    standZ: planeZ + STAND,
    centre,
    start(slow) {
      wake(game, slow);
    },
    press: () => {
      if (match) return feedDuo(match.press());
      return feed(press(game, specs, currentPrefs().best));
    },
    leave() {
      leave(game);
    },
    setPaused(paused) {
      if (match) match.setPaused(paused);
      else setPaused(game, paused);
    },
    paused: () => (match ? match.paused() : game.paused),
    startDuo(link, header, role, slow) {
      match = new DuoMatch(link, walls, header, role, { still: options.reducedMotion, slow });
      return match;
    },
    stopDuo() {
      match = null;
    },
    duo: () => match,
    step(dt, input) {
      if (match) return feedDuo(match.step(dt, input));
      const mur = game.mur;
      slowmo.rest = Math.max(0, slowmo.rest - dt);
      const near = !options.reducedMotion && game.screen === "jeu" && !game.paused && lastBrickNear(mur);
      slowmo.on = near && slowmo.rest === 0 && slowmo.spentAt !== mur.notes && slowmo.used < 1.2;
      if (slowmo.on) slowmo.used += dt;
      else if (slowmo.used > 0) {
        if (near) slowmo.spentAt = mur.notes;
        slowmo.used = 0;
        slowmo.rest = 0.5;
      }
      return feed(advanceGame(game, slowmo.on ? dt * 0.3 : dt, input, specs));
    },
    state: () => (match ? duoArcadeState(match.view(), levels.length, currentPrefs().album.length) : { ...arcadeState(game), album: currentPrefs().album.length }),
    tick(time, dt) {
      since += dt;
      const busy = game.screen !== "veille" || match !== null;
      if (painter && match) {
        painter.drawDuo(match.view(), { time, dt, best: 0, touch: options.touch });
        picture.needsUpdate = true;
        since = 0;
      } else if (painter && (busy || since >= 1 / 12)) {
        const prefs = currentPrefs();
        painter.draw(game, { time, dt: busy ? dt : since, best: prefs.best, touch: options.touch, slow: slowmo.on, album: prefs.album.length });
        picture.needsUpdate = true;
        since = 0;
      }
      // The room takes the screen's light: brighter while it is awake, a little flash on every case opened.
      flash *= Math.exp(-dt * 5);
      const awake = game.screen === "veille" && !match ? 0.55 : 1;
      light.intensity = (options.highQuality ? 14 : 10) * awake + (options.reducedMotion ? 0 : flash * 6);
      (halo.material as THREE.MeshBasicMaterial).opacity = 0.28 * awake + 0.08 * Math.sin(time * 0.8) + (options.reducedMotion ? 0 : flash * 0.2);
    },
    game: () => game,
  };
}
