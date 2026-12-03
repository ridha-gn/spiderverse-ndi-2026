// The visitor's flashlight: a beam that leaves the hand (low and to the right of
// the eyes), follows the gaze with a slight delay like something held, and shows
// the dust of the air it crosses. It adds light; nothing else in the museum gets
// darker when it is on. There is no battery: it never runs out.
//
// It has two lights in the same head: the ordinary white one, and an
// ultraviolet one. The ultraviolet light barely lights anything (a faint
// violet), but makes the fluorescent marks glow (fluorescence.ts). Only one is
// on at a time; switching from one to the other fades one out as the other
// comes in.

import * as THREE from "three";
import { UV_BEAM } from "./fluorescence";
import { beamTexture } from "./textures";

/** What the flashlight is doing: off, white light, or ultraviolet light. */
export type LightMode = "off" | "white" | "uv";

export const TORCH = {
  /** Brightness of the beam one metre from the lens. */
  power: 90,
  /** How far the beam carries, in metres. */
  reach: 30,
  /**
   * How fast the light weakens with distance. Real light follows 2, which either burns what is one
   * metre away or shows nothing on a wall ten metres away; close to 1, the pool stays readable
   * across a whole room.
   */
  decay: 1.15,
  /** Half the angle of the cone, in radians: a bright heart about 60 cm wide on a wall 2 m away, in a pool of 2 m. */
  angle: 0.5,
  /** The ultraviolet light: its colour, and its power as a share of the white light's. Faint on purpose: it shows the marks, not the place. */
  uvColour: 0x7a52ff,
  uvPower: 0.14,
  /** The hand catches up with the gaze at this rate (per second): higher is stiffer. */
  follow: 16,
  /** Where the lens is, seen from the eyes: to the right, below, slightly ahead. Within the visitor's radius, so never in a wall. */
  lens: new THREE.Vector3(0.2, -0.2, -0.2),
} as const;

export type Flashlight = {
  /** Goes in the scene: the light, the point it aims at and the dust. */
  group: THREE.Group;
  /** Is any light on? Which one? */
  lit(): boolean;
  mode(): LightMode;
  set(mode: LightMode): void;
  /** How bright the white beam is right now, from 0 to 1 (it comes on and goes off in a few hundredths of a second). */
  level(): number;
  /** How bright the ultraviolet beam is right now, from 0 to 1. */
  uvLevel(): number;
  /**
   * Call every frame, once the camera is in place. `allowed` goes from 1 (walking) to 0 (examining an
   * object: the hand is lowered), `viewHeight` is the height of the picture in pixels. `held` is where
   * the hand holds the lens and where it points, seen from the eyes; without a hand the beam follows the gaze.
   */
  tick(
    time: number,
    dt: number,
    camera: THREE.PerspectiveCamera,
    allowed: number,
    viewHeight: number,
    held?: { lens: THREE.Vector3; axis: THREE.Vector3 } | null,
  ): void;
};

const MOTES_VERTEX = /* glsl */ `
  uniform vec3 uLens;
  uniform vec3 uAxis;
  uniform float uTime;
  uniform float uLevel;
  uniform float uCos;
  uniform float uScale;
  varying float vGlow;
  const vec3 BOX = vec3(7.0, 5.0, 7.0);
  void main() {
    // Each grain drifts slowly on its own; the cloud is endless: it wraps around the beam.
    vec3 p = position + vec3(
      sin(uTime * 0.11 + position.y * 3.0) * 0.3,
      uTime * 0.03 * (0.4 + fract(position.x * 7.0)),
      cos(uTime * 0.09 + position.x * 2.0) * 0.3);
    vec3 centre = uLens + uAxis * 3.0;
    p = centre + mod(p - centre + BOX * 0.5, BOX) - BOX * 0.5;
    vec3 to = p - uLens;
    float distance = length(to);
    float inside = smoothstep(uCos, mix(uCos, 1.0, 0.5), dot(to / distance, uAxis));
    float near = smoothstep(0.3, 0.8, distance) * (1.0 - smoothstep(3.2, 6.2, distance));
    vGlow = inside * near * uLevel / (1.0 + distance * distance * 0.1);
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    float size = (0.007 + 0.011 * fract(position.z * 13.0)) * uScale / -view.z;
    gl_PointSize = vGlow > 0.002 ? max(size, 1.5) : 0.0;
  }
`;
const MOTES_FRAGMENT = /* glsl */ `
  uniform vec3 uColour;
  varying float vGlow;
  void main() {
    float soft = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(uColour, soft * vGlow);
  }
`;
const WHITE = new THREE.Color(0xfff4e2);
const MOTE_WHITE = new THREE.Color(1, 0.96, 0.88);

/** `steady`: for people who asked for less motion, the beam stays locked to the gaze, with no delay. */
export function createFlashlight(highQuality: boolean, steady: boolean): Flashlight {
  const group = new THREE.Group();
  const light = new THREE.SpotLight(0xfff4e2, 0, TORCH.reach, TORCH.angle, 1, TORCH.decay);
  // The picture the lens throws: a bright heart, a softer pool around it, the faint rings of the reflector.
  light.map = beamTexture();
  group.add(light, light.target);

  const count = highQuality ? 620 : 280;
  const scatter = new Float32Array(count * 3);
  for (let i = 0; i < scatter.length; i += 1) scatter[i] = Math.random() * 7;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(scatter, 3));
  const uniforms = {
    uLens: { value: new THREE.Vector3() },
    uAxis: { value: new THREE.Vector3(0, 0, -1) },
    uTime: { value: 0 },
    uLevel: { value: 0 },
    uCos: { value: Math.cos(TORCH.angle) },
    uScale: { value: 600 },
    uColour: { value: MOTE_WHITE.clone() },
  };
  const violet = new THREE.Color(TORCH.uvColour);
  const motes = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: MOTES_VERTEX,
      fragmentShader: MOTES_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  motes.frustumCulled = false;
  motes.visible = false;
  group.add(motes);

  const aim = new THREE.Quaternion();
  const spot = new THREE.Vector3();
  let mode: LightMode = "off";
  let level = 0;
  let uv = 0;
  let started = false;
  /** Eases a level towards 1 or 0: quick to come on, a little slower to go. */
  const ease = (value: number, on: boolean, dt: number) => {
    const next = value + ((on ? 1 : 0) - value) * (1 - Math.exp(-dt * (on ? 30 : 22)));
    return !on && next < 0.002 ? 0 : next;
  };

  return {
    group,
    lit: () => mode !== "off",
    mode: () => mode,
    set(value) {
      mode = value;
    },
    level: () => level,
    uvLevel: () => uv,
    tick(time, dt, camera, allowed, viewHeight, held) {
      // The hand follows the head a moment later; on the first frame it is simply where the head is.
      if (!started || steady) aim.copy(camera.quaternion);
      else aim.slerp(camera.quaternion, 1 - Math.exp(-dt * TORCH.follow));
      started = true;
      level = ease(level, mode === "white", dt);
      uv = ease(uv, mode === "uv", dt);
      const shown = level * allowed;
      const shownUv = uv * allowed;

      if (held) {
        // The light leaves the lens the hand holds, and goes where the hand points. The source never
        // goes further from the eyes than the visitor's own radius, so it cannot end up behind a wall.
        light.position.copy(held.lens).clampLength(0, 0.38).applyQuaternion(camera.quaternion).add(camera.position);
        spot.copy(held.axis).multiplyScalar(7).applyQuaternion(camera.quaternion).add(light.position);
      } else {
        light.position.copy(TORCH.lens).applyQuaternion(aim).add(camera.position);
        // The beam meets the centre of the view about seven metres ahead.
        spot.set(0, 0, -7).applyQuaternion(aim).add(camera.position);
      }
      light.target.position.copy(spot);
      // One light, two colours: while one fades out the other fades in.
      const white = TORCH.power * shown;
      const violetPower = TORCH.power * TORCH.uvPower * shownUv;
      light.intensity = white + violetPower;
      if (light.intensity > 0) light.color.copy(WHITE).lerp(violet, violetPower / light.intensity);

      // The fluorescent marks read where the ultraviolet beam is.
      UV_BEAM.uLens.value.copy(light.position);
      UV_BEAM.uAxis.value.copy(spot).sub(light.position).normalize();
      UV_BEAM.uCos.value = Math.cos(TORCH.angle);
      UV_BEAM.uLevel.value = shownUv;

      const dusty = shown + 0.3 * shownUv;
      motes.visible = dusty > 0.01;
      if (motes.visible) {
        uniforms.uLens.value.copy(light.position);
        uniforms.uAxis.value.copy(UV_BEAM.uAxis.value);
        uniforms.uTime.value = time;
        uniforms.uLevel.value = dusty * 0.85;
        uniforms.uColour.value.copy(MOTE_WHITE).lerp(violet, shownUv / (shown + shownUv + 1e-6));
        uniforms.uScale.value = viewHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      }
    },
  };
}
