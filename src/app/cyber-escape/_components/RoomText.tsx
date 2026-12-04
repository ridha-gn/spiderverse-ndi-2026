"use client";

// The security room in words: the text-only mode (no 3D), and the list of equipment under the 3D view so
// that everything in the room can be reached with the keyboard or a screen reader. Each item says where
// it stands, what state it is in, and opens it.

import { CHALLENGES, CURATOR, EQUIPMENT, EQUIPMENT_IDS, INCIDENT_ID, equipmentState, nextStep, type EquipmentId, type EquipmentState, type Stage } from "../_lib/game";
import styles from "./escape.module.css";

const NB = " ";

const PLACE: Record<EquipmentId, string> = {
  web: "Sur le bureau central, face au mur d’écrans, le poste SOC-01\u00a0: deux moniteurs, un clavier, et le bouton d’alimentation qui clignote en veille.",
  wall: "Le mur nord, un pan du vieux musée garni de 24 casiers d’archives numérotés. L’un d’eux garde la clé de preuve.",
  forensics: "Dans le coin ouest, la station d’analyse forensic-01\u00a0: un ordinateur portable isolé du réseau, posé sur un dock USB.",
  network: "Contre le mur est, la baie B2 de 42 unités\u00a0: panneau de brassage, commutateur aux voyants qui clignotent, pare-feu fw-zt-01, serveurs, onduleur.",
  door: "Au sud, la porte blindée de la salle, verrouillée, et son clavier à six chiffres.",
};

const STATE_LABEL: Record<EquipmentState, string> = { locked: "verrouillé", open: "accessible", solved: "accès accordé" };
const STATE_COLOUR: Record<EquipmentState, string> = { locked: "text-[#ff6b5e]", open: "text-[#fbbf24]", solved: "text-[#3ee08f]" };

/** The order of the shortcuts 1 to 5. */
export const SHORTCUTS: readonly EquipmentId[] = EQUIPMENT_IDS;

export function RoomText({ stage, meter, onOpen, full }: { stage: Stage; meter: number; onOpen: (id: EquipmentId) => void; full: boolean }) {
  const next = nextStep(stage);
  return (
    <section aria-labelledby="salle-texte" className={full ? "mx-auto max-w-4xl px-4 py-6" : "px-3 py-3"}>
      <h2 id="salle-texte" className={full ? "font-display text-2xl font-extrabold" : "sr-only"}>
        La salle de sécurité
      </h2>
      {full && (
        <div className={`${styles.fade} mt-3 space-y-2 text-[#cdeee8]`}>
          <p>
            Une salle sans fenêtre, éclairée par les écrans. Au mur, neuf moniteurs de vidéosurveillance passent en boucle les salles du musée{NB}: les images y sont{" "}
            {meter > 50 ? "encore nettes" : meter > 20 ? "à moitié effacées" : "presque blanches"}. Une horloge murale égrène la nuit.
          </p>
          <p>
            Sur le tableau blanc, un ticket d’incident{NB}: «{NB}{INCIDENT_ID} — effacements en cours sur srv-memoire-01, compte {CURATOR.name} utilisé hors horaires{NB}».
            Des câbles courent au sol vers la baie. {meter <= 20 ? "Le gyrophare rouge tourne au plafond." : ""}
          </p>
        </div>
      )}
      <ol className={full ? "mt-5 space-y-3" : "relative flex gap-2 overflow-x-auto"}>
        {SHORTCUTS.map((id, index) => {
          const state = equipmentState(stage, id);
          const info = EQUIPMENT[id];
          const challenge = info.challenge ? CHALLENGES.find((c) => c.id === info.challenge) : null;
          return (
            <li key={id} className={full ? "rounded-xl border border-[#1c3a44] bg-[#0b141b] p-4" : "shrink-0"}>
              {full && (
                <>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#2dd4bf]">
                    {challenge ? `${challenge.field} · ` : ""}
                    <span className={STATE_COLOUR[state]}>{STATE_LABEL[state]}</span>
                    {id === next && state !== "solved" ? " · prochaine étape" : ""}
                  </p>
                  <h3 className="mt-1 font-bold">{info.name}</h3>
                  <p className="mt-1 text-sm text-[#9cc4bc]">{PLACE[id]}</p>
                </>
              )}
              <button
                type="button"
                onClick={() => onOpen(id)}
                aria-disabled={state === "locked"}
                aria-keyshortcuts={String(index + 1)}
                className={`${full ? "mt-3" : ""} inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-bold ${
                  state === "locked" ? "border-[#3a2a2a] text-[#9c8a8a]" : id === next ? "border-[#2dd4bf] bg-[#2dd4bf]/15 text-[#e6fffb]" : "border-[#1c3a44] text-[#e6fffb]"
                } hover:bg-[#2dd4bf]/20`}
              >
                <span aria-hidden="true" className={`${styles.led} ${STATE_COLOUR[state]} ${state === "open" ? styles.blink : ""}`} />
                <kbd className="text-xs text-[#9cc4bc]">{index + 1}</kbd>
                {full ? `${info.verb}` : info.short}
                {!full && <span className="sr-only"> ({STATE_LABEL[state]})</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
