// « Cyber Escape Challenge »: the security room in 3D on the game's page (/salles/cyber-escape). The room
// itself (20 m by 14 m, every object usable) is built by soc-room.ts, the same one as behind the museum's
// balcony door; this file is its host: the renderer, the camera on the player's eyes, walking (walker.ts),
// and aiming at objects from the centre of the screen.
// Controls: arrows or WASD to walk (left and right arrows turn, unless the mouse is captured), the mouse
// to look (a click captures it on a computer), E, Enter or a click to use what is aimed at. On a phone:
// a joystick, a drag to look, and an « Utiliser » button (SecurityRoom3D.tsx).
// Loaded lazily (three.js stays in src/app/immersion/); everything is drawn, no file to download.

import * as THREE from "three";
import { clientLogger } from "@/lib/logger/client";
import { BREW_SECONDS, humMix, newCoffee, speedFactor, tickCoffee, pressCoffee, type Coffee } from "@/app/cyber-escape/_lib/room-life";
import { placeHum, play } from "@/app/cyber-escape/_lib/sound";
import type { CyberLock } from "../_lib/cyber";
import { SOC_BOUNDS } from "./soc-layout";
import { buildSocRoom, type SecurityRoomState } from "./soc-room";
import { PITCH_LIMIT, clickAction, stepWalker, type Walker } from "./walker";

export type { SecurityRoomState };

export type SecurityRoom = {
  update(state: SecurityRoomState): void;
  setPaused(paused: boolean): void;
  /** The joystick, each between -1 and 1; zero when the finger is lifted. */
  move(input: { forward: number; strafe: number }): void;
  /** Uses the object aimed at, if any. */
  use(): void;
  resize(): void;
  dispose(): void;
};

type Options = {
  reduced: boolean;
  onPick: (lock: CyberLock) => void;
  onAim: (lock: CyberLock | null) => void;
  /** The coffee machine changed (a cup started, is ready, was drunk) or the energy moved by a point. */
  onCoffee?: (coffee: Coffee, drank: boolean) => void;
};

const COFFEE: CyberLock = "decor-coffee";

const EYE = 1.65;
const REACH = 3;

export function createSecurityRoom(canvas: HTMLCanvasElement, options: Options): SecurityRoom {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04070b);
  scene.fog = new THREE.Fog(0x04070b, 14, 30);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 50);
  const group = new THREE.Group();
  scene.add(group);
  const room = buildSocRoom(group, { reduced: options.reduced, museum: false });
  let walker: Walker = { x: room.spawn.x, z: room.spawn.z, yaw: room.spawn.yaw, pitch: -0.05 };
  // The coffee machine is used right here, in the room: E brews, E again drinks (room-life.ts).
  let coffee: Coffee = newCoffee();
  let shownEnergy = 0;
  const showCoffee = (drank = false) => {
    shownEnergy = Math.round(coffee.energy);
    room.setCoffee(coffee.phase, coffee.phase === "brewing" ? 1 - coffee.brewLeft / BREW_SECONDS : coffee.phase === "ready" ? 1 : 0);
    options.onCoffee?.(coffee, drank);
  };
  const brewOrDrink = () => {
    const before = coffee;
    coffee = pressCoffee(coffee);
    if (coffee === before) return;
    const drank = coffee.cups > before.cups;
    play(drank ? "sip" : "brew");
    showCoffee(drank);
  };

  // ---- Input ----
  const pressed = new Set<string>();
  const stick = { forward: 0, strafe: 0 };
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  let locked = false;
  let paused = false;

  const onLockChange = () => {
    locked = document.pointerLockElement === canvas;
  };
  const release = () => {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  };

  // ---- Aiming: a ray from the centre of the screen, as far as the player can reach ----
  const raycaster = new THREE.Raycaster();
  raycaster.far = REACH;
  const centre = new THREE.Vector2(0, 0);
  const pointer = new THREE.Vector2();
  let aimed: CyberLock | null = null;
  const lockAt = (at: THREE.Vector2): CyberLock | null => {
    raycaster.setFromCamera(at, camera);
    const hit = raycaster.intersectObjects(room.interactables, false)[0];
    return hit ? ((hit.object.userData.target as { lock: CyberLock }).lock ?? null) : null;
  };
  const setAim = (lock: CyberLock | null) => {
    if (lock === aimed) return;
    aimed = lock;
    room.setAim(lock);
    options.onAim(lock);
  };
  const pick = (lock: CyberLock | null) => {
    if (!lock || paused) return;
    if (lock === COFFEE) {
      brewOrDrink();
      return;
    }
    pressed.clear();
    release();
    options.onPick(lock);
  };

  let drag: { id: number; x: number; y: number; yaw: number; pitch: number; moved: boolean } | null = null;
  const onDown = (event: PointerEvent) => {
    if (locked) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: walker.yaw, pitch: walker.pitch, moved: false };
  };
  const onMove = (event: PointerEvent) => {
    if (locked) {
      walker = { ...walker, yaw: walker.yaw - event.movementX * 0.0025, pitch: clampPitch(walker.pitch - event.movementY * 0.0025) };
      return;
    }
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    if (drag.moved) walker = { ...walker, yaw: drag.yaw - dx * 0.005, pitch: clampPitch(drag.pitch - dy * 0.004) };
  };
  const onUp = (event: PointerEvent) => {
    if (locked) {
      pick(aimed);
      return;
    }
    const wasDrag = drag?.moved;
    drag = null;
    if (wasDrag) return;
    // A click captures the mouse (or, where it cannot be, uses the centre of the view); a tap uses what it touched.
    const action = clickAction({ pointer: event.pointerType, canLock: finePointer && lockable && Boolean(canvas.requestPointerLock) });
    if (action === "capture") capture();
    else if (action === "use-centre") pick(aimed);
    else {
      const rect = canvas.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      pick(lockAt(pointer));
    }
  };
  // Pointer lock refused (an iframe, an old browser, a test browser): dragging still looks around, a click uses the centre.
  let lockable = true;
  const refuse = (error?: unknown) => {
    lockable = false;
    clientLogger.warn("Cyber Escape · Salle 3D", "capture de la souris refusée", { error: String(error ?? "pointerlockerror") });
  };
  const capture = () => {
    try {
      const request = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      request?.catch?.(refuse);
    } catch (error) {
      refuse(error);
    }
  };
  const onLockError = () => refuse();
  const onCancel = () => {
    drag = null;
  };
  const MOVE_KEYS = new Set(["w", "a", "s", "d", "z", "q", "arrowup", "arrowdown", "arrowleft", "arrowright"]);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === "e" || key === "enter") {
      event.preventDefault();
      pick(aimed);
      return;
    }
    if (!MOVE_KEYS.has(key)) return;
    event.preventDefault();
    pressed.add(key);
  };
  const onKeyUp = (event: KeyboardEvent) => pressed.delete(event.key.toLowerCase());
  const onBlur = () => pressed.clear();

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  canvas.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("blur", onBlur);
  document.addEventListener("pointerlockchange", onLockChange);
  document.addEventListener("pointerlockerror", onLockError);
  canvas.style.cursor = "crosshair";
  canvas.style.touchAction = "pan-y";

  // WASD, and ZQSD for French keyboards; left and right arrows turn unless the mouse is captured.
  const keyInput = () => {
    const on = (...keys: string[]) => (keys.some((k) => pressed.has(k)) ? 1 : 0);
    const forward = on("w", "z", "arrowup") - on("s", "arrowdown");
    const sideways = on("d") - on("a", "q");
    const arrows = on("arrowright") - on("arrowleft");
    return locked ? { forward, strafe: sideways + arrows, turn: 0 } : { forward, strafe: sideways, turn: -arrows };
  };

  // ---- The loop ----
  let frame = 0;
  let last = performance.now();
  const target = new THREE.Vector3();
  const render = (now: number) => {
    frame = requestAnimationFrame(render);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (paused) return;
    const keys = keyInput();
    const input = { forward: keys.forward + stick.forward, strafe: keys.strafe + stick.strafe, turn: keys.turn, look: 0 };
    const before = coffee;
    coffee = tickCoffee(coffee, dt);
    if (coffee.phase !== before.phase) play("ready");
    if (coffee.phase !== before.phase || Math.round(coffee.energy) !== shownEnergy) showCoffee();
    else if (coffee.phase === "brewing") room.setCoffee("brewing", 1 - coffee.brewLeft / BREW_SECONDS);
    if (input.forward || input.strafe || input.turn) walker = stepWalker(walker, input, dt, room.colliders, SOC_BOUNDS, 0.3, speedFactor(coffee.energy));
    placeHum(humMix(walker));
    camera.position.set(walker.x, EYE, walker.z);
    target.set(walker.x - Math.sin(walker.yaw) * Math.cos(walker.pitch), EYE + Math.sin(walker.pitch), walker.z - Math.cos(walker.yaw) * Math.cos(walker.pitch));
    camera.lookAt(target);
    camera.updateMatrixWorld();
    setAim(lockAt(centre));
    room.tick(now / 1000, dt);
    renderer.render(scene, camera);
  };

  const resize = () => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // On a narrow screen, a wider view so the room still reads.
    camera.fov = width < height ? 80 : 66;
    camera.updateProjectionMatrix();
  };
  resize();
  frame = requestAnimationFrame(render);

  // ?debug=1: where the player stands and what they aim at, and a way to place them (tests, demo recordings).
  const debug = new URLSearchParams(window.location.search).has("debug");
  if (debug) {
    (window as unknown as { __cyberRoom?: unknown }).__cyberRoom = {
      state: () => ({ ...walker, aimed, locked, paused, coffee }),
      place: (x: number, z: number, yaw: number, pitch = 0) => {
        walker = { x, z, yaw, pitch: clampPitch(pitch) };
      },
    };
  }

  return {
    update: room.setState,
    setPaused(value) {
      paused = value;
      if (value) {
        pressed.clear();
        stick.forward = stick.strafe = 0;
        release();
      }
    },
    move(input) {
      stick.forward = clampUnit(input.forward);
      stick.strafe = clampUnit(input.strafe);
    },
    use() {
      pick(aimed);
    },
    resize,
    dispose() {
      cancelAnimationFrame(frame);
      if (debug) delete (window as unknown as { __cyberRoom?: unknown }).__cyberRoom;
      release();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("blur", onBlur);
      document.removeEventListener("pointerlockchange", onLockChange);
      document.removeEventListener("pointerlockerror", onLockError);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const materials = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const material of materials) {
          for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
          material.dispose();
        }
      });
      renderer.dispose();
    },
  };
}

const clampPitch = (pitch: number) => Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch));
const clampUnit = (value: number) => Math.max(-1, Math.min(1, value || 0));
