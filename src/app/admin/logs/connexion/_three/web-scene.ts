// The login page's 3D web: the logs' 24-hour web as a lit object, with a few errors caught in it.
// three.js is imported only here, and this module is only reached through a dynamic import()
// (../LoginWebScene.tsx), so the login page's first load never contains it. Decorative: the drops are
// the fixed WEB_DROPS, never real incidents.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { WEB_DROPS, webDepth, webPoint } from "../../_lib/login-scene";
import { LEVEL_COLOR, TOILE } from "../../_lib/theme";

export type WebSceneOptions = {
  /** "still": one frame, re-drawn on resize only. "live": animated. */
  mode: "still" | "live";
  /** Small screen or touch: fewer particles, lower pixel ratio. */
  compact: boolean;
  /** Called once when the scene cannot go on (context lost, build error); the caller falls back. */
  onFailure: (message: string, error?: unknown) => void;
};

export type WebScene = { setVisible(visible: boolean): void; dispose(): void };

const RADIUS = 2.6;
const SPOKES = 12;
const RINGS = [0.16, 0.26, 0.36, 0.46, 0.56, 0.66, 0.76, 0.86, 0.95];
const ANCHORS = [1.5, 7.5, 13.5, 19.5];
const RIPPLE_SECONDS = 2.6;

const vec = (hours: number, r: number) => {
  const p = webPoint(hours, r, RADIUS);
  return new THREE.Vector3(p.x, p.y, p.z);
};

function haloTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.45)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The threads (spokes, sagging rings, anchor threads), merged into one geometry. */
function threadGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < SPOKES; i++) {
    const points = [0.05, 0.3, 0.6, 0.85, 1.03].map((f) => vec(i * 2, RADIUS * f));
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 32, 0.014, 5, false));
  }
  for (const f of RINGS) {
    const r = RADIUS * f;
    for (let i = 0; i < SPOKES; i++) {
      const a = vec(i * 2, r);
      const b = vec(i * 2 + 2, r);
      const sag = a.clone().add(b).multiplyScalar(0.5 * 0.93);
      sag.z = webDepth(r * 0.93, RADIUS);
      parts.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, sag, b), 10, 0.009, 4, false));
    }
  }
  for (const h of ANCHORS) {
    const far = vec(h, RADIUS * 3.2);
    far.z = 0.6;
    parts.push(new THREE.TubeGeometry(new THREE.LineCurve3(vec(h, RADIUS * 1.03), far), 8, 0.009, 4, false));
  }
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  if (!merged) throw new Error("threads could not be merged");
  return merged;
}

export function createWebScene(host: HTMLElement, { mode, compact, onFailure }: WebSceneOptions): WebScene {
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  const renderer = keep(new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" }));
  const canvas = renderer.domElement;
  let raf = 0;
  let visible = true;
  let disposed = false;
  let failed = false;
  const listeners: (() => void)[] = [];
  let observer: ResizeObserver | null = null;

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    observer?.disconnect();
    listeners.forEach((remove) => remove());
    disposables.forEach((d) => d.dispose());
    canvas.remove();
  }

  function fail(message: string, error?: unknown) {
    if (failed || disposed) return;
    failed = true;
    dispose();
    onFailure(message, error);
  }

  const onContextLost = (event: Event) => {
    event.preventDefault();
    fail("Contexte WebGL perdu");
  };
  canvas.addEventListener("webglcontextlost", onContextLost);
  listeners.push(() => canvas.removeEventListener("webglcontextlost", onContextLost));

  try {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, compact ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    // Fog towards the page colour gives depth; it follows the camera distance (see resize).
    const fog = new THREE.Fog(TOILE.night, 9, 17);
    scene.fog = fog;
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    camera.position.set(0, 0, 10);

    // A cool key light, a soft fill, a blue rim; the main error's red light tints the threads near it.
    scene.add(new THREE.AmbientLight(0x8890c0, 0.5));
    const key = new THREE.DirectionalLight(TOILE.silk, 1.4);
    key.position.set(-3, 4, 6);
    scene.add(key);
    const rim = new THREE.PointLight(TOILE.glow, 40, 18);
    rim.position.set(4, -2, 4);
    scene.add(rim);

    const web = new THREE.Group();
    scene.add(web);

    const threadMaterial = keep(
      new THREE.MeshStandardMaterial({ color: TOILE.silk, emissive: TOILE.glow, emissiveIntensity: 0.28, roughness: 0.3, metalness: 0.2 }),
    );
    web.add(new THREE.Mesh(keep(threadGeometry()), threadMaterial));

    // Caught errors: an emissive drop with a halo, sized by its (made-up) occurrences.
    const halo = keep(haloTexture());
    const dropGeometry = keep(new THREE.SphereGeometry(1, 32, 16));
    const main = WEB_DROPS.reduce((a, b) => (b.size > a.size ? b : a));
    let mainPosition = new THREE.Vector3();
    for (const drop of WEB_DROPS) {
      const color = LEVEL_COLOR[drop.level];
      const position = vec(drop.hours, RADIUS * drop.f);
      const radius = 0.05 + 0.11 * drop.size;
      const sphere = new THREE.Mesh(
        dropGeometry,
        keep(new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1, roughness: 0.15, metalness: 0 })),
      );
      sphere.position.copy(position);
      sphere.scale.setScalar(radius);
      web.add(sphere);
      const glow = new THREE.Sprite(
        keep(new THREE.SpriteMaterial({ map: halo, color, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 })),
      );
      glow.position.copy(position);
      glow.scale.setScalar(radius * 9);
      web.add(glow);
      if (drop === main) {
        mainPosition = position;
        const red = new THREE.PointLight(LEVEL_COLOR.error, 6, 2.4);
        red.position.copy(position).add(new THREE.Vector3(0, 0, 0.3));
        web.add(red);
      }
    }

    // The « catch »: a ripple leaving the main error, like the board's web.
    const rippleMaterial = keep(
      new THREE.MeshBasicMaterial({
        color: LEVEL_COLOR.error,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const ripple = new THREE.Mesh(keep(new THREE.RingGeometry(0.96, 1, 64)), rippleMaterial);
    ripple.position.copy(mainPosition);
    web.add(ripple);

    // Signals: small lights running along the spokes.
    const spokes = Array.from({ length: SPOKES }, (_, i) => new THREE.CatmullRomCurve3([0.05, 0.5, 1].map((f) => vec(i * 2, RADIUS * f))));
    const signals = Array.from({ length: 5 }, (_, i) => {
      const material = keep(
        new THREE.SpriteMaterial({ map: halo, color: TOILE.glow, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }),
      );
      const sprite = new THREE.Sprite(material);
      sprite.scale.setScalar(0.22);
      web.add(sprite);
      return { sprite, material, spoke: (i * 5) % SPOKES, t: i / 5, speed: 0.12 + (i % 3) * 0.04 };
    });

    // Dust in the air.
    const count = compact ? 120 : 260;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 9;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1;
    }
    const dustGeometry = keep(new THREE.BufferGeometry());
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const dust = new THREE.Points(
      dustGeometry,
      keep(new THREE.PointsMaterial({ color: TOILE.glow, size: 0.035, transparent: true, opacity: 0.45, depthWrite: false })),
    );
    scene.add(dust);

    // The web turns a little towards the pointer (live only).
    const target = { x: 0, y: 0 };
    const look = { x: 0, y: 0 };
    if (mode === "live") {
      const onPointer = (e: PointerEvent) => {
        target.x = (e.clientX / window.innerWidth) * 2 - 1;
        target.y = (e.clientY / window.innerHeight) * 2 - 1;
      };
      window.addEventListener("pointermove", onPointer);
      listeners.push(() => window.removeEventListener("pointermove", onPointer));
    }

    const render = (t: number) => {
      look.x += (target.x - look.x) * 0.04;
      look.y += (target.y - look.y) * 0.04;
      web.rotation.y = -0.5 + Math.sin(t * 0.25) * 0.05 + look.x * 0.18;
      web.rotation.x = 0.22 + Math.sin(t * 0.31) * 0.03 + look.y * 0.12;
      web.rotation.z = Math.sin(t * 0.17) * 0.02;

      const k = mode === "still" ? 0.35 : (t % RIPPLE_SECONDS) / RIPPLE_SECONDS;
      ripple.scale.setScalar(0.15 + k * 0.9);
      rippleMaterial.opacity = (1 - k) * 0.85;

      for (const s of signals) {
        if (mode === "live") s.t += s.speed / 60;
        if (s.t > 1) {
          s.t = 0;
          s.spoke = Math.floor(Math.random() * SPOKES);
        }
        s.sprite.position.copy(spokes[s.spoke].getPoint(s.t));
        s.material.opacity = Math.sin(s.t * Math.PI) * 0.9;
      }
      dust.rotation.y = t * 0.01;
      dust.position.y = Math.sin(t * 0.2) * 0.1;
      renderer.render(scene, camera);
    };

    const start = performance.now();
    const loop = () => {
      raf = 0;
      if (disposed || !visible) return;
      try {
        render((performance.now() - start) / 1000);
      } catch (error) {
        fail("Rendu 3D interrompu", error);
        return;
      }
      raf = requestAnimationFrame(loop);
    };

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h || disposed) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Keep the whole web in frame, from a wide desktop half to a short phone band.
      camera.position.z = w / h < 1 ? 10 / Math.max(w / h, 0.6) : h / w > 0.6 ? 10 : 9;
      fog.near = camera.position.z - 1;
      fog.far = camera.position.z + 7;
      camera.updateProjectionMatrix();
      if (mode === "still") render(0);
    };
    observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    if (mode === "live") raf = requestAnimationFrame(loop);

    return {
      setVisible(next: boolean) {
        visible = next;
        if (mode !== "live" || disposed) return;
        if (visible && !raf) raf = requestAnimationFrame(loop);
        if (!visible && raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      dispose,
    };
  } catch (error) {
    fail("Scène 3D impossible à construire", error);
    return { setVisible() {}, dispose };
  }
}
