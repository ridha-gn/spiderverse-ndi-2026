// Real assets (scans, agency models, satellite maps) that replace parts of the
// code-built models. Each one is listed with its source and licence in
// CREDITS.md and in a LICENSE.txt beside the file, under public/models/.
//
// The rule: the code-built model is shown at once and stays if the file does
// not arrive. A real asset is an upgrade, never a condition for seeing the exhibit.

import * as THREE from "three";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clientLogger } from "@/lib/logger/client";

const BASE = "/models/";
const COMPONENT = "Musée · Immersion 3D";

/** No browser (tests, server rendering) or a visitor who asked to save data: keep the code-built models. */
function wanted(): boolean {
  if (typeof window === "undefined") return false;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return !connection?.saveData;
}

function failed(file: string, error: unknown) {
  clientLogger.warn(COMPONENT, "Modèle réel indisponible : la maquette de l’équipe reste affichée", {
    file,
    error: error instanceof Error ? error.message : String(error),
  });
}

let loader: Promise<GLTFLoader> | null = null;
/** The glTF loader, fetched the first time a real model is needed. Draco's decoder is only fetched for compressed files. */
function gltfLoader(): Promise<GLTFLoader> {
  loader ??= Promise.all([
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three/examples/jsm/loaders/DRACOLoader.js"),
  ]).then(([gltf, draco]) => new gltf.GLTFLoader().setDRACOLoader(new draco.DRACOLoader().setDecoderPath("/draco/")));
  return loader;
}

/** The box that the meshes inside `slot` occupy, in the slot's own coordinates. */
function localBox(slot: THREE.Object3D): THREE.Box3 {
  slot.updateWorldMatrix(true, true);
  const inverse = slot.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  slot.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    // Many copies of one shape (the beads of a virus): the box must cover every copy, not the shape alone.
    const source = child instanceof THREE.InstancedMesh ? child : child.geometry;
    source.computeBoundingBox();
    if (!source.boundingBox) return;
    box.union(part.copy(source.boundingBox).applyMatrix4(child.matrixWorld).applyMatrix4(inverse));
  });
  return box;
}

export type RealOptions = {
  /** Turns the asset (radians, XYZ) before it is fitted, when its own axes differ from ours. */
  rotate?: [number, number, number];
  /** Stands on the floor of the box instead of floating at its centre. */
  onFloor?: boolean;
  /** Size relative to the box of the part it replaces (1 = just fits inside). */
  size?: number;
  /** Last touches on the loaded asset: materials, hidden parts. */
  prepare?: (model: THREE.Object3D) => void;
  /** Called once the asset stands in the model, to adjust what surrounds it. */
  placed?: () => void;
};

/** Files without normals (converted scans) would look faceted: give them smooth shading. */
function smooth(model: THREE.Object3D) {
  model.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || child.geometry.attributes.normal) return;
    child.geometry.computeVertexNormals();
    const material = child.material as THREE.MeshStandardMaterial;
    material.flatShading = false;
    material.needsUpdate = true;
  });
}

/**
 * Replaces the code-built content of `slot` by a real asset once it has loaded.
 * The asset is scaled and placed to occupy the same box, so the model still fits its display case.
 */
/**
 * A whole model that is not part of a display case (the visitor's hand). Null when it is not
 * wanted (data saving) or does not arrive: whatever needs it must work without it.
 */
export async function loadScene(file: string): Promise<THREE.Group | null> {
  return (await loadModel(file))?.scene ?? null;
}

/** The same, with the animations the file carries (the receptionist's gestures). */
export async function loadModel(file: string): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] } | null> {
  if (!wanted()) return null;
  try {
    const gltf = await (await gltfLoader()).loadAsync(BASE + file);
    return { scene: gltf.scene, animations: gltf.animations };
  } catch (error) {
    failed(file, error);
    return null;
  }
}

export function real(slot: THREE.Object3D, file: string, options: RealOptions = {}): void {
  if (!wanted()) return;
  const target = localBox(slot);
  if (target.isEmpty()) return;
  gltfLoader()
    .then((gltf) => gltf.loadAsync(BASE + file))
    .then(({ scene: model }) => {
      if (options.rotate) model.rotation.set(...options.rotate);
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const room = target.getSize(new THREE.Vector3());
      const scale = Math.min(room.x / size.x, room.y / size.y, room.z / size.z) * (options.size ?? 1);
      const fitted = new THREE.Group();
      fitted.add(model);
      fitted.scale.setScalar(scale);
      const from = box.getCenter(new THREE.Vector3());
      const to = target.getCenter(new THREE.Vector3());
      if (options.onFloor) {
        from.y = box.min.y;
        to.y = target.min.y;
      }
      fitted.position.copy(to).addScaledVector(from, -scale);
      smooth(model);
      options.prepare?.(model);

      for (const child of [...slot.children]) {
        slot.remove(child);
        child.traverse((old) => {
          if (old instanceof THREE.Mesh) old.geometry.dispose();
        });
      }
      slot.add(fitted);
      // The display case may have to dress the newcomer (a souvenir that is still a ghost).
      for (let parent: THREE.Object3D | null = slot; parent; parent = parent.parent) parent.userData.onSwap?.();
      options.placed?.();
    })
    .catch((error: unknown) => failed(file, error));
}

const textures = new Map<string, Promise<THREE.Texture>>();

type MapSlot = "map" | "bumpMap" | "emissiveMap" | "alphaMap";

/**
 * Replaces a texture drawn in code by a real image (a satellite map, a telescope picture) once it has loaded.
 * `ready` is called at that moment, for what depends on the image being there.
 */
export function realMap(material: THREE.MeshStandardMaterial | THREE.SpriteMaterial, slot: MapSlot, file: string, ready?: () => void): void {
  if (!wanted()) return;
  let texture = textures.get(file);
  if (!texture) {
    texture = new THREE.TextureLoader().loadAsync(BASE + file).then((loaded) => {
      loaded.colorSpace = slot === "bumpMap" || slot === "alphaMap" ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      loaded.anisotropy = 4;
      return loaded;
    });
    textures.set(file, texture);
  }
  texture
    .then((loaded) => {
      (material as unknown as Record<MapSlot, THREE.Texture>)[slot] = loaded;
      material.needsUpdate = true;
      ready?.();
    })
    .catch((error: unknown) => failed(file, error));
}
