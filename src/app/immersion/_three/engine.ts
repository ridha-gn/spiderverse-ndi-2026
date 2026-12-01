// The immersive museum's engine: renderer, first-person camera, walking,
// collisions, doorway transitions and "what am I looking at". It knows nothing
// about React: the page gives it callbacks and reads its small API.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  buildRoom,
  buildRotunda,
  collide,
  setRestored,
  type Area,
  type Exhibit3D,
  type RoomInfo,
  type Target,
} from "./world";

export type { Exhibit3D, RoomInfo, Target };

export type MuseumContent = {
  rooms: RoomInfo[];
  room: { slug: string; name: string };
  exhibits: Exhibit3D[];
};

export type MuseumEvents = {
  onArea(name: string): void;
  onNearby(target: Target | null): void;
  onInteract(target: Target): void;
  onLock(locked: boolean): void;
  onFade(dark: boolean): void;
};

export type MuseumOptions = {
  touch: boolean;
  reducedMotion: boolean;
  /** Test mode: no pointer capture, so the scene can be driven by plain drags and clicks. */
  debug: boolean;
};

export type MuseumState = {
  area: string;
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  nearby: string | null;
  fps: number;
  locked: boolean;
  paused: boolean;
};

export type MuseumApi = {
  dispose(): void;
  setPaused(paused: boolean): void;
  setSaved(ids: readonly string[], animate: boolean): void;
  requestLock(): void;
  /** Joystick input: x = strafe, y = forward, each between -1 and 1. */
  setMove(x: number, y: number): void;
  /** Examine or enter whatever is in front of the visitor. */
  interact(): void;
  state(): MuseumState;
  /** Test helper: advance the simulation by `frames` steps of 1/60 s, then draw once. */
  step(frames: number): void;
};

const EYE = 1.65;
const SPEED = 3.3; // metres per second: a brisk museum walk
const REACH = { exhibit: 3.4, door: 5.5, exit: 5.5 };

export function createMuseum(
  container: HTMLElement,
  content: MuseumContent,
  events: MuseumEvents,
  options: MuseumOptions,
): MuseumApi {
  const highQuality = !options.touch;
  const renderer = new THREE.WebGLRenderer({ antialias: highQuality, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.touch ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = highQuality;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline:none;cursor:grab";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Vue en trois dimensions du musée");
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06070d);
  scene.fog = new THREE.FogExp2(0x06070d, 0.018);
  // A neutral studio environment so that brass, gold and glass have something to reflect.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.28;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(options.touch ? 76 : 68, 1, 0.1, 90);
  camera.rotation.order = "YXZ";

  const rotunda = buildRotunda(content.rooms, highQuality);
  const room = buildRoom(content.room, content.exhibits, highQuality);
  const areas: Area[] = [rotunda, room];
  scene.add(rotunda.group, room.group);

  let area = rotunda;
  let yaw = 0;
  let pitch = 0;
  let paused = false;
  let travelling = false;
  let locked = false;
  let disposed = false;
  let nearby: Target | null = null;
  const position = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const move = { x: 0, y: 0 };
  const keys = new Set<string>();

  function enter(next: Area, from?: string) {
    area = next;
    for (const a of areas) a.group.visible = a === next;
    const spawn = next.spawn(from);
    position.set(spawn.x, EYE, spawn.z);
    yaw = spawn.yaw;
    pitch = 0;
    velocity.set(0, 0, 0);
    events.onArea(next.name);
  }
  enter(rotunda);

  /** Walk through a doorway: fade to black, change room, fade back in. */
  function travel(next: Area, from: string) {
    if (travelling) return;
    travelling = true;
    events.onFade(true);
    window.setTimeout(() => {
      if (disposed) return;
      enter(next, from);
      events.onFade(false);
      window.setTimeout(() => (travelling = false), 400);
    }, options.reducedMotion ? 60 : 420);
  }

  function activate(target: Target) {
    if (travelling || paused) return;
    if (target.kind === "door") {
      if (target.open && target.slug === room.id) travel(room, rotunda.id);
      else events.onInteract(target);
    } else if (target.kind === "exit") {
      travel(rotunda, room.id);
    } else {
      events.onInteract(target);
    }
  }

  // ---- What is the visitor looking at? ------------------------------------
  const raycaster = new THREE.Raycaster();
  const centre = new THREE.Vector2(0, 0);
  function pick(ndc: THREE.Vector2, reachScale = 1): Target | null {
    raycaster.setFromCamera(ndc, camera);
    raycaster.far = 9;
    const hit = raycaster.intersectObjects(area.interactables, false)[0];
    if (!hit) return null;
    const target = hit.object.userData.target as Target;
    return hit.distance <= REACH[target.kind] * reachScale ? target : null;
  }

  // ---- Input ---------------------------------------------------------------
  function requestLock() {
    if (options.touch || options.debug || paused) return;
    try {
      // Some browsers return a promise that rejects when the lock is refused.
      const result = canvas.requestPointerLock() as unknown;
      if (result instanceof Promise) result.catch(() => {});
    } catch {
      // Pointer capture unavailable: dragging to look still works.
    }
  }
  const onLockChange = () => {
    locked = document.pointerLockElement === canvas;
    events.onLock(locked);
  };
  const turn = (dx: number, dy: number, sensitivity: number) => {
    yaw -= dx * sensitivity;
    pitch = THREE.MathUtils.clamp(pitch - dy * sensitivity, -1.25, 1.25);
  };
  const onMouseMove = (event: MouseEvent) => {
    if (locked && !paused) turn(event.movementX, event.movementY, 0.0022);
  };

  let drag: { id: number; x: number; y: number; startX: number; startY: number; time: number } | null = null;
  const onPointerDown = (event: PointerEvent) => {
    if (paused) return;
    if (locked) {
      if (nearby) activate(nearby);
      return;
    }
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, time: performance.now() };
    canvas.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId || locked || paused) return;
    turn(event.clientX - drag.x, event.clientY - drag.y, options.touch ? 0.0058 : 0.004);
    drag.x = event.clientX;
    drag.y = event.clientY;
  };
  const onPointerUp = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return;
    const moved = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
    const quick = performance.now() - drag.time < 450;
    drag = null;
    if (moved > 7 || !quick || paused) return;
    // A tap or a plain click: touch something, or (desktop) start looking around.
    const rect = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const target = pick(ndc, 1.6);
    if (target) activate(target);
    else requestLock();
  };

  const typing = (event: KeyboardEvent) => {
    const element = event.target as HTMLElement | null;
    return Boolean(element && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(element.tagName));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (paused || typing(event)) return;
    // event.code is the key's position, so this is WASD on QWERTY and ZQSD on AZERTY.
    keys.add(event.code);
    if (event.code.startsWith("Arrow") || event.code === "Space") event.preventDefault();
    if ((event.code === "KeyE" || event.code === "Enter" || event.code === "Space") && nearby && !event.repeat) activate(nearby);
  };
  const onKeyUp = (event: KeyboardEvent) => keys.delete(event.code);
  const onBlur = () => keys.clear();

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  document.addEventListener("pointerlockchange", onLockChange);
  document.addEventListener("mousemove", onMouseMove);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  const resize = () => {
    const width = container.clientWidth || 1;
    const height = container.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  // ---- Frame loop ----------------------------------------------------------
  const clock = new THREE.Clock();
  const wish = new THREE.Vector3();
  let frame = 0;
  let frames = 0;
  let fps = 0;
  let fpsSince = performance.now();
  let pickTime = 0;
  let bob = 0;
  let time = 0; // simulated seconds, drives every animation

  function update(dt: number) {
    time += dt;
    if (!paused && !travelling) {
      const forward = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) + move.y;
      const strafe = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0) + move.x;
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      wish.set(-sin * forward + cos * strafe, 0, -cos * forward - sin * strafe);
      if (wish.lengthSq() > 1) wish.normalize();
      wish.multiplyScalar(SPEED);
      velocity.lerp(wish, 1 - Math.exp(-dt * 11)); // smooth start and stop
      position.x += velocity.x * dt;
      position.z += velocity.z * dt;
      collide(position, area.colliders);
      area.constrain(position);
      collide(position, area.colliders);

      const speed = Math.hypot(velocity.x, velocity.z);
      if (!options.reducedMotion) bob += dt * speed * 2.4;

      const through = area.trigger(position);
      if (through) activate(through);

      pickTime += dt;
      if (pickTime > 0.09) {
        pickTime = 0;
        const target = pick(centre);
        if (JSON.stringify(target) !== JSON.stringify(nearby)) {
          nearby = target;
          events.onNearby(target);
        }
      }
    } else {
      velocity.set(0, 0, 0);
    }
    area.tick(time, dt);
    camera.position.set(position.x, EYE + (options.reducedMotion ? 0 : Math.sin(bob) * 0.028), position.z);
    camera.rotation.set(pitch, yaw, 0);
  }

  function loop() {
    if (disposed) return;
    frame = requestAnimationFrame(loop);
    update(Math.min(clock.getDelta(), 0.05));
    renderer.render(scene, camera);
    frames += 1;
    const now = performance.now();
    if (now - fpsSince >= 1000) {
      fps = Math.round((frames * 1000) / (now - fpsSince));
      frames = 0;
      fpsSince = now;
    }
  }
  loop();

  return {
    setMove(x, y) {
      move.x = x;
      move.y = y;
    },
    requestLock,
    interact() {
      if (nearby) activate(nearby);
    },
    setPaused(next) {
      paused = next;
      keys.clear();
      if (next && document.pointerLockElement === canvas) document.exitPointerLock();
    },
    setSaved(ids, animate) {
      setRestored(room, ids, animate);
    },
    step(count) {
      for (let i = 0; i < count; i += 1) update(1 / 60);
      renderer.render(scene, camera);
    },
    state() {
      return {
        area: area.id,
        x: Number(position.x.toFixed(2)),
        z: Number(position.z.toFixed(2)),
        yaw: Number(yaw.toFixed(2)),
        pitch: Number(pitch.toFixed(2)),
        nearby: nearby ? (nearby.kind === "exhibit" ? nearby.id : `${nearby.kind}:${"slug" in nearby ? nearby.slug : nearby.name}`) : null,
        fps,
        locked,
        paused,
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      document.removeEventListener("pointerlockchange", onLockChange);
      document.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const material of materials) {
          (material as THREE.MeshStandardMaterial).map?.dispose();
          material.dispose();
        }
      });
      environment.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
