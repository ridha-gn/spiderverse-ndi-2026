// The materials of the casino hall, shared by the room and every game table (docs/superpowers/specs/
// 2026-12-06-casino-tables-design.md §9.2): a deep-navy carpet with a lattice of stars, a plum damask for the walls,
// walnut, green baize, brass and padded oxblood leather, all drawn on a canvas in code (textures.ts).
//
// How to use them:
//   const m = casinoMaterials(highQuality);
//   new THREE.Mesh(geometry, m.walnut);
// Each map is one tile. On a small piece (a table's top, a rail) the geometry's own UVs are fine. On a large surface
// (a wall, a long beam), give the geometry its tiles with `tileUvs(geometry, metresAcross, metresUp, CASINO_TILE.walnut)`
// so the pattern keeps its size whatever the surface's size. Never change a shared material: clone it.
// `tileUvs` scales every face alike, so it is exact on the face that measures across × up; a box's other faces get an
// approximate grain. Never `dispose()` a shared material or its map either: the engine disposes them once, at teardown,
// and a table that disposed its own would make the next one upload them again.

import * as THREE from "three";
import { baizeTexture, casinoCarpetTexture, damaskTexture, leatherTexture, walnutTexture } from "./textures";

export type CasinoMaterialName = "carpet" | "fabric" | "walnut" | "baize" | "brass" | "leather" | "wainscot";
export type CasinoMaterials = Record<CasinoMaterialName, THREE.MeshStandardMaterial>;

/** The size of one tile of each map, in metres (across, up). Brass has no map. */
export const CASINO_TILE = {
  carpet: [1.2, 1.2],
  fabric: [1.5, 1.5],
  walnut: [2, 0.5],
  wainscot: [2, 0.5],
  baize: [0.6, 0.6],
  leather: [0.3, 0.3],
} as const satisfies Record<Exclude<CasinoMaterialName, "brass">, readonly [number, number]>;

const made = new Map<boolean, CasinoMaterials>();

/** The casino's materials, made once per quality and shared: a second call returns the same objects. */
export function casinoMaterials(highQuality: boolean): CasinoMaterials {
  const known = made.get(highQuality);
  if (known) return known;
  // On a phone, the maps are sampled more simply (less anisotropy): they cost less, and look the same at its size.
  const sharp = <T extends THREE.Texture>(texture: T) => {
    texture.anisotropy = highQuality ? 8 : 2;
    return texture;
  };
  const walnutMap = sharp(walnutTexture());
  const materials: CasinoMaterials = {
    carpet: new THREE.MeshStandardMaterial({ map: sharp(casinoCarpetTexture()), roughness: 0.95, metalness: 0 }),
    fabric: new THREE.MeshStandardMaterial({ map: sharp(damaskTexture()), roughness: 0.9, metalness: 0 }),
    walnut: new THREE.MeshStandardMaterial({ map: walnutMap, roughness: 0.5, metalness: 0.1 }),
    baize: new THREE.MeshStandardMaterial({ map: sharp(baizeTexture()), roughness: 0.95, metalness: 0 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb5893b, roughness: 0.35, metalness: 0.9 }),
    leather: new THREE.MeshStandardMaterial({ map: sharp(leatherTexture()), roughness: 0.6, metalness: 0 }),
    // The wainscot: the same walnut, darker.
    wainscot: new THREE.MeshStandardMaterial({ map: walnutMap, color: 0xa88068, roughness: 0.55, metalness: 0 }),
  };
  made.set(highQuality, materials);
  return materials;
}

/**
 * Scales a geometry's UVs (each face from 0 to 1, as three.js makes them) so that a map whose tile is `tile` metres
 * repeats over a face of `across` by `up` metres. Returns the same geometry.
 */
export function tileUvs<T extends THREE.BufferGeometry>(geometry: T, across: number, up: number, tile: readonly [number, number]): T {
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute | undefined;
  if (!uv) return geometry;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * across) / tile[0], (uv.getY(i) * up) / tile[1]);
  uv.needsUpdate = true;
  return geometry;
}

/**
 * A copy of a shared material whose map repeats `across` × `up` times: for one large surface with fixed UVs (a face
 * of the room's box). The copy shares the map's image (one upload).
 */
export function repeated(material: THREE.MeshStandardMaterial, across: number, up: number): THREE.MeshStandardMaterial {
  const copy = material.clone();
  if (material.map) {
    copy.map = material.map.clone();
    copy.map.repeat.set(across, up);
  }
  return copy;
}
