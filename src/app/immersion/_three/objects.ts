// The exhibits as 3D objects. Every exhibit of the museum has its own model,
// built in code from the modelling kit (original work). Some models then swap
// one part for a real, freely licensed asset once it has loaded (assets.ts).
// docs/ASSETS_3D.md lists, exhibit by exhibit, what is modelled here, what is
// real, and which other scanned or agency models could still come in.

import * as THREE from "three";
import type { ExhibitObject } from "./kit";
import { fusee, observatoireLunaire, ondes, philae, saladeLunaire, trouNoir, webb } from "./models/espace";
import { archiveCode, cadenas, capsuleAdn, ecoleConnectee, nanoOrdinateur, proteine, reseauMondial } from "./models/numerique";
import { accordParis, airesProtegees, hauteMer, lynx, ozone, panneauxSolaires, tokamak } from "./models/planete";
import { arnMessager, balance, crispr, filtreEau, globules, poliovirus, vaccin } from "./models/sante";
import { fauteuil, galaxie, microscope, objectifs, pompe, reparation, robinet } from "./models/societe";

export type { ExhibitObject };

const MODELS: Record<string, () => ExhibitObject> = {
  "espace-01": philae,
  "espace-02": ondes,
  "espace-03": fusee,
  "espace-04": trouNoir,
  "espace-05": webb,
  "espace-f1": saladeLunaire,
  "espace-f2": observatoireLunaire,
  "sante-01": crispr,
  "sante-02": poliovirus,
  "sante-03": vaccin,
  "sante-04": balance,
  "sante-05": arnMessager,
  "sante-f1": filtreEau,
  "sante-f2": globules,
  "planete-01": accordParis,
  "planete-02": panneauxSolaires,
  "planete-03": ozone,
  "planete-04": lynx,
  "planete-05": hauteMer,
  "planete-f1": airesProtegees,
  "planete-f2": tokamak,
  "numerique-01": nanoOrdinateur,
  "numerique-02": cadenas,
  "numerique-03": reseauMondial,
  "numerique-04": archiveCode,
  "numerique-05": proteine,
  "numerique-f1": ecoleConnectee,
  "numerique-f2": capsuleAdn,
  "societe-01": fauteuil,
  "societe-02": galaxie,
  "societe-03": reparation,
  "societe-04": objectifs,
  "societe-05": pompe,
  "societe-f1": microscope,
  "societe-f2": robinet,
};

/** Ids of the exhibits that have a model (checked against the museum content by a test). */
export const MODEL_IDS = Object.keys(MODELS);

/**
 * An exhibit without a model is shown as an empty stand with a red marker and
 * reported in the console: a missing model must be obvious, never disguised.
 */
function missing(id: string): ExhibitObject {
  console.warn(`[musée 3D] aucun modèle pour l’œuvre « ${id} »`);
  const group = new THREE.Group();
  const marker = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 40), new THREE.MeshBasicMaterial({ color: 0xff5a5a }));
  group.add(marker);
  return { group };
}

/** Builds the model of an exhibit and scales it to fit its display case. */
export function makeObject(id: string): ExhibitObject {
  const object = (MODELS[id] ?? (() => missing(id)))();
  const box = new THREE.Box3().setFromObject(object.group);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  // The model turns inside a 0.86 m wide, 0.92 m tall case: it must fit whatever its angle.
  const scale = Math.min(0.8 / Math.hypot(size.x, size.z), 0.72 / size.y);
  const holder = new THREE.Group();
  object.group.position.sub(centre);
  holder.add(object.group);
  holder.scale.setScalar(scale);
  return { group: holder, tick: object.tick };
}
