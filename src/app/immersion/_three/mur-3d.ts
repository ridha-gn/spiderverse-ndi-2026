// « Le Mur de l'Oubli » played in 3D, on the far wall of its room in the « Galerie haute ».
// The rules are the very same as on the /mur page (src/app/(app)/mur/_lib/wall.ts, tested there):
// this file only draws the game on the wall, in metres, with real bricks that fall out of it.
// The game field (800 × 600 units, y downwards) is mapped onto a vertical rectangle of the wall.

import * as THREE from "three";
import { FIELD, createMur, launch, step, type BrickSpec, type Input, type Mur, type MurEvent, type Power } from "../../(app)/mur/_lib/wall";
import { glowTexture } from "./textures";

/** One field unit in metres: the field is 4.96 m wide and 3.72 m high. */
export const UNIT = 0.0062;
/** Height of the field's bottom edge above the floor. */
export const BASE = 0.3;
export const FIELD_W = FIELD.w * UNIT;
export const FIELD_H = FIELD.h * UNIT;

/** From the field (units, y downwards) to the wall (metres, centred on x = 0, y upwards). */
export const toWallX = (x: number) => (x - FIELD.w / 2) * UNIT;
export const toWallY = (y: number) => BASE + (FIELD.h - y) * UNIT;
/** From a point on the wall back to the field, for a pointer aiming at it. */
export const toFieldX = (x: number) => x / UNIT + FIELD.w / 2;

/**
 * The vertical field of view, in degrees, that shows the whole field and its frame from `distance`
 * metres away on a screen `aspect` wide (width / height): a phone held upright needs a wide lens.
 * Above and below the field, about a fifth of the screen each stays free for the score and the buttons.
 */
export function fieldFov(distance: number, aspect: number): number {
  const high = 2 * Math.atan((FIELD_H * 0.8) / distance);
  const wide = 2 * Math.atan((FIELD_W * 0.54) / distance / Math.max(0.3, aspect));
  return THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(Math.max(high, wide)), 40, 100);
}

export type ArcadeState = {
  phase: Mur["phase"];
  paused: boolean;
  score: number;
  lives: number;
  /** Rooms whose row of bricks is down. */
  cleared: string[];
  rows: number;
};

export type Arcade = {
  group: THREE.Group;
  /** The wall's surface (z), and where the player stands to see all of it. */
  planeZ: number;
  standZ: number;
  /** The middle of the field, where the eyes go. */
  centre: THREE.Vector3;
  /** A new game if none is running (or the last one is over); otherwise the same game goes on. */
  start(slow: boolean): void;
  launch(): void;
  setPaused(paused: boolean): void;
  paused(): boolean;
  /** One frame of play: the rules move the ball, the wall follows. */
  step(dt: number, input: Input): MurEvent[];
  state(): ArcadeState | null;
  /** The drawing: called every frame, playing or not (falling pieces keep falling). */
  tick(time: number, dt: number): void;
  /** Test hook: the game itself. */
  game(): Mur | null;
};

const COLOURS = {
  reel: new THREE.Color("#14b8a6"),
  reelCracked: new THREE.Color("#0c5d55"),
  futur: new THREE.Color("#8b84f5"),
  futurCracked: new THREE.Color("#3b3f7a"),
};
const POWER_COLOURS: Record<Power, number> = { large: 0x7dd3fc, ciseaux: 0xf0abfc, fusee: 0xfcd34d };
const DEBRIS = 140;
const MAX_BALLS = 6;

export function buildArcade(specs: readonly BrickSpec[], rooms: readonly string[], planeZ: number, reducedMotion: boolean): Arcade {
  const group = new THREE.Group();
  let mur: Mur | null = null;
  let paused = false;
  const centre = new THREE.Vector3(0, BASE + FIELD_H / 2, planeZ);

  // The field's back: a dark panel, and behind the rows of bricks a warm light that shows through every hole.
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_W, FIELD_H), new THREE.MeshStandardMaterial({ color: 0x0f1224, roughness: 0.9 }));
  panel.position.set(0, BASE + FIELD_H / 2, planeZ - 0.2);
  group.add(panel);
  const light = new THREE.Mesh(
    new THREE.PlaneGeometry(FIELD_W, 1.5),
    new THREE.MeshBasicMaterial({ map: glowTexture("255,214,160"), color: 0xffe2b8, transparent: true, depthWrite: false, toneMapped: false }),
  );
  light.position.set(0, toWallY(165), planeZ - 0.19);
  group.add(light);
  // A brass frame on three sides: the walls the ball bounces off.
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a45c, roughness: 0.3, metalness: 1 });
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, FIELD_H + 0.08, 0.3), brass);
    post.position.set(side * (FIELD_W / 2 + 0.04), BASE + FIELD_H / 2, planeZ - 0.05);
    group.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(FIELD_W + 0.16, 0.08, 0.3), brass);
  lintel.position.set(0, BASE + FIELD_H + 0.04, planeZ - 0.05);
  group.add(lintel);
  // The edge below which a ball is lost: a thin line of red light.
  const edge = new THREE.Mesh(new THREE.BoxGeometry(FIELD_W, 0.015, 0.02), new THREE.MeshBasicMaterial({ color: 0xff5a5f, toneMapped: false }));
  edge.position.set(0, BASE + 0.01, planeZ);
  group.add(edge);

  // The bricks: one copy of a box per exhibit, coloured like on the page (real facts teal, souvenirs lavender).
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const brickMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.05 });
  const bricks = new THREE.InstancedMesh(unit, brickMaterial, specs.length);
  bricks.castShadow = true;
  group.add(bricks);
  const o = new THREE.Object3D();
  const colour = new THREE.Color();

  // The ball(s), the paddle, the bonuses falling towards it.
  const ballMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const haloMaterial = new THREE.SpriteMaterial({ map: glowTexture("255,244,224"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const balls = Array.from({ length: MAX_BALLS }, () => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.065, 20, 14), ballMaterial);
    const halo = new THREE.Sprite(haloMaterial);
    halo.scale.setScalar(0.42);
    ball.add(halo);
    ball.visible = false;
    group.add(ball);
    return ball;
  });
  const paddle = new THREE.Mesh(unit, new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, emissive: 0xf59e0b, emissiveIntensity: 0.45 }));
  group.add(paddle);
  const bonuses = Array.from({ length: 4 }, () => {
    const mesh = new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  });

  // Pieces of the broken bricks: they leave the wall, fall to the floor, and fade.
  const debris = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.05, 0.06), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), DEBRIS);
  debris.frustumCulled = false;
  group.add(debris);
  const pieces = Array.from({ length: DEBRIS }, () => ({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, life: 0 }));
  let nextPiece = 0;
  for (let i = 0; i < DEBRIS; i += 1) {
    o.position.set(0, -10, 0);
    o.scale.setScalar(0.001);
    o.updateMatrix();
    debris.setMatrixAt(i, o.matrix);
    debris.setColorAt(i, COLOURS.reel);
  }

  function burst(x: number, y: number, kind: "reel" | "futur") {
    if (reducedMotion) return;
    for (let i = 0; i < 7; i += 1) {
      const p = pieces[nextPiece];
      debris.setColorAt(nextPiece, kind === "futur" ? COLOURS.futur : COLOURS.reel);
      nextPiece = (nextPiece + 1) % DEBRIS;
      const a = (i / 7) * Math.PI * 2;
      Object.assign(p, {
        x: x + Math.cos(a) * 0.12,
        y: y + Math.sin(a) * 0.05,
        z: planeZ + 0.1,
        vx: Math.cos(a) * 0.9,
        vy: 0.6 + ((i * 37) % 10) * 0.12,
        vz: 1 + ((i * 53) % 10) * 0.12,
        spin: (i % 2 ? 1 : -1) * (3 + i),
        life: 2.2,
      });
    }
    if (debris.instanceColor) debris.instanceColor.needsUpdate = true;
  }

  function drawBricks() {
    if (!mur) return;
    mur.bricks.forEach((b, i) => {
      o.position.set(toWallX(b.x + b.w / 2), toWallY(b.y + b.h / 2), planeZ);
      o.rotation.set(0, 0, 0);
      // A cracked brick sinks a little into the wall; a broken one is gone.
      const depth = b.left < b.max ? 0.18 : 0.24;
      if (b.alive) o.scale.set((b.w - 2) * UNIT, (b.h - 2) * UNIT, depth);
      else o.scale.setScalar(0.0001);
      o.position.z = planeZ - (0.24 - depth) / 2;
      o.updateMatrix();
      bricks.setMatrixAt(i, o.matrix);
      const full = b.kind === "futur" ? COLOURS.futur : COLOURS.reel;
      const cracked = b.kind === "futur" ? COLOURS.futurCracked : COLOURS.reelCracked;
      bricks.setColorAt(i, colour.copy(cracked).lerp(full, b.left / b.max));
    });
    bricks.instanceMatrix.needsUpdate = true;
    if (bricks.instanceColor) bricks.instanceColor.needsUpdate = true;
  }

  let slowNow = false;
  function newGame(slow: boolean) {
    slowNow = slow;
    mur = createMur(specs, rooms, { slow });
    paused = false;
    drawBricks();
  }
  // The wall stands from the start, before anyone plays.
  newGame(false);

  return {
    group,
    planeZ,
    standZ: planeZ + 4.6,
    centre,
    start(slow) {
      if (!mur || mur.phase === "perdu" || mur.phase === "gagne") newGame(slow);
      paused = false;
    },
    launch() {
      if (!mur || paused) return;
      // After the last ball or the last brick, the same press builds the wall again for a new game.
      if (mur.phase === "perdu" || mur.phase === "gagne") newGame(slowNow);
      else launch(mur);
    },
    setPaused(value) {
      paused = value;
    },
    paused: () => paused,
    step(dt, input) {
      if (!mur || paused) return [];
      const events = step(mur, dt, input);
      let changed = false;
      for (const e of events) {
        if (e.type === "touche" || e.type === "casse") changed = true;
        if (e.type === "casse") {
          const b = mur.bricks.find((brick) => brick.id === e.id);
          if (b) burst(toWallX(b.x + b.w / 2), toWallY(b.y + b.h / 2), b.kind);
        }
      }
      if (changed) drawBricks();
      return events;
    },
    state: () =>
      mur ? { phase: mur.phase, paused, score: mur.score, lives: mur.lives, cleared: [...mur.cleared], rows: mur.rows.length } : null,
    tick(time, dt) {
      if (mur) {
        balls.forEach((mesh, i) => {
          const ball = mur!.balls[i];
          mesh.visible = Boolean(ball);
          if (ball) mesh.position.set(toWallX(ball.x), toWallY(ball.y), planeZ + 0.16);
        });
        const p = mur.paddle;
        paddle.position.set(toWallX(p.x + p.w / 2), toWallY(p.y + p.h / 2), planeZ + 0.1);
        paddle.scale.set(p.w * UNIT, p.h * UNIT, 0.2);
        bonuses.forEach((mesh, i) => {
          const item = mur!.falling[i];
          mesh.visible = Boolean(item);
          if (!item) return;
          mesh.position.set(toWallX(item.x + item.w / 2), toWallY(item.y + item.h / 2), planeZ + 0.14);
          mesh.scale.set(item.w * UNIT, item.h * UNIT, 0.12);
          mesh.rotation.y = time * 3;
          (mesh.material as THREE.MeshBasicMaterial).color.setHex(POWER_COLOURS[item.power]);
        });
      }
      // The falling pieces.
      let moving = false;
      pieces.forEach((p, i) => {
        if (p.life <= 0) return;
        moving = true;
        p.life -= dt;
        p.vy -= 9.8 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y < 0.03) {
          p.y = 0.03;
          p.vy = Math.abs(p.vy) * 0.25;
          p.vx *= 0.6;
          p.vz *= 0.6;
        }
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(p.life * p.spin, p.life * p.spin * 0.7, 0);
        o.scale.setScalar(p.life > 0 ? Math.min(1, p.life / 0.6) : 0.001);
        o.updateMatrix();
        debris.setMatrixAt(i, o.matrix);
      });
      if (moving) debris.instanceMatrix.needsUpdate = true;
      (light.material as THREE.MeshBasicMaterial).opacity = 0.85 + 0.1 * Math.sin(time * 2.1);
    },
    game: () => mur,
  };
}
