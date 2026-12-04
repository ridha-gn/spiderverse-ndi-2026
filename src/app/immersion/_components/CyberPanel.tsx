"use client";

// An equipment of the Cyber Escape game, in the security room of the 3D visit. The camera stays close to
// the object; this panel beside it says where the mission stands and opens the equipment itself (the same
// full-screen views as on /salles/cyber-escape, with their checks on the server). The game is the one
// the server keeps for this browser: started here or on the room's page, it is the same night.

import Link from "next/link";
import { useEffect, useState, type Ref } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/Icon";
import { displayFont } from "@/lib/fonts";
import { LockerGate } from "../../cyber-escape/_components/LockerGate";
import { ExitDoor } from "../../cyber-escape/_components/ExitDoor";
import { ForensicStation } from "../../cyber-escape/_components/ForensicStation";
import { ServerRack } from "../../cyber-escape/_components/ServerRack";
import { Workstation } from "../../cyber-escape/_components/Workstation";
import { liveMeter, refresh, restartGame, startGame, useEscape, usePrefs } from "../../cyber-escape/_lib/client";
import { ARCHIVE_MEMORY, BADGE, EQUIPMENT, ROOM_PATH, RULES, equipmentState, nextStep, solvedCount } from "../../cyber-escape/_lib/game";
import { EvidencePanel, Objective } from "../../cyber-escape/_components/Guide";
import styles from "../../cyber-escape/_components/escape.module.css";
import { DECOR } from "../../cyber-escape/_lib/decor";
import { CYBER_OBJECTS, decorOf, isCyberObject, type CyberObject } from "../_lib/cyber";

const NB = " ";
const quiet = "inline-flex min-h-11 items-center justify-center rounded-xl border-2 border-thread px-4 font-semibold text-white hover:bg-thread";
const primary = "inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 font-semibold text-white hover:bg-primary-700 disabled:opacity-50";
const SHELL =
  "panel-in theme-toile absolute bottom-0 right-0 max-h-[64dvh] w-full overflow-y-auto rounded-t-2xl bg-night p-4 text-white shadow-2xl sm:top-0 sm:max-h-none sm:max-w-xl sm:rounded-none sm:p-6";

type Props = {
  /** An equipment of the game, or a piece of the decoration (`decor-<id>`): `verrou:<lock>` in the scene. */
  lock: string;
  souvenirs: number;
  onLeave: () => void;
  /** Back to the balcony, from the room's exit sign. */
  onLeaveRoom: () => void;
  ref?: Ref<HTMLElement>;
};

export function CyberPanel({ lock, souvenirs, onLeave, onLeaveRoom, ref }: Props) {
  const { view, at, loaded, busy } = useEscape();
  const prefs = usePrefs();
  const [using, setUsing] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!loaded) void refresh();
  }, [loaded]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const decorId = decorOf(lock);
  if (decorId) {
    // The decoration: a line of the story or a security tip, never an answer of the mission.
    const decor = DECOR[decorId];
    return (
      <aside ref={ref} aria-label={decor.name} className={`${SHELL} ${displayFont.variable}`}>
        <button type="button" onClick={onLeave} data-track="3D : cyber, reculer" className={`${quiet} mb-4`}>
          <span aria-hidden="true">←&nbsp;</span>Reculer
        </button>
        <p className="text-xs font-bold uppercase tracking-widest text-glow">Salle de sécurité · {decor.name}</p>
        <h2 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">{decor.title}</h2>
        <p className="mt-3 leading-relaxed text-lavender">{decor.text}</p>
        {decorId === "balcony" && (
          <button type="button" onClick={onLeaveRoom} data-track="3D : cyber, retour au balcon" className={`${primary} mt-5`}>
            Retourner au balcon
          </button>
        )}
      </aside>
    );
  }
  if (!isCyberObject(lock)) return null;
  const id: CyberObject = lock;
  const state = equipmentState(view.stage, id);
  const meter = Math.round(liveMeter(view, at, now));
  const close = () => setUsing(false);

  return (
    <aside ref={ref} aria-label="Cyber Escape Challenge" className={`${SHELL} ${displayFont.variable}`}>
      <button type="button" onClick={onLeave} data-track="3D : cyber, reculer" className={`${quiet} mb-4`}>
        <span aria-hidden="true">←&nbsp;</span>Reculer
      </button>
      <p className="text-xs font-bold uppercase tracking-widest text-glow">Cyber Escape Challenge · salle de sécurité</p>
      <h2 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">{CYBER_OBJECTS[id].name}</h2>
      {loaded && view.started && (
        <>
          <Objective view={view} className="mt-3" />
          <EvidencePanel evidence={view.evidence} className="mt-3" />
        </>
      )}

      {!loaded ? (
        <p role="status" className="mt-4 text-lavender">
          Connexion à la salle de sécurité…
        </p>
      ) : !view.started ? (
        <div className="mt-4 space-y-3 text-lavender">
          <p>
            L’Effaceur, une IA hors de contrôle, efface les souvenirs du musée. Trois défis (sécurité web, investigation numérique, sécurité réseau) mènent au code
            d’arrêt de la porte de sortie. La Jauge de l’Oubli baisse pendant {Math.round(RULES.duration / 60)}{NB}minutes et à chaque erreur.
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={primary} disabled={busy} onClick={() => void startGame(prefs.noTimer)} data-track="3D : cyber, commencer">
              Commencer la mission
            </button>
            <button type="button" className={quiet} disabled={busy} onClick={() => void startGame(true)}>
              Sans chrono
            </button>
          </div>
        </div>
      ) : view.stage.exit ? (
        <div role="status" className="mt-4 rounded-xl border border-mint/40 bg-[#0f3d36] p-4">
          <p className="font-display text-xl font-extrabold text-mint">
            <Icon name="valide" className="mr-2" />
            L’Effaceur est arrêté
          </p>
          <p className="mt-2 text-white/90">
            Onzième souvenir sauvé{NB}: «{NB}{ARCHIVE_MEMORY.title}{NB}» ({ARCHIVE_MEMORY.year}, {ARCHIVE_MEMORY.label.toLowerCase()}). Badge «{NB}{BADGE.title}
            {NB}», {BADGE.line}. Le musée gardait {souvenirs} souvenirs du futur{NB}; celui-ci complète le billet.
          </p>
          <Link href={ROOM_PATH} className={`${quiet} mt-3`}>
            Voir le score et les leçons
          </Link>
        </div>
      ) : view.failed ? (
        <div role="status" className="mt-4 space-y-3 text-lavender">
          <p>La Jauge de l’Oubli est à zéro{NB}: L’Effaceur a gagné cette nuit. Une nouvelle nuit peut commencer.</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={primary} onClick={() => void restartGame(false)}>
              Recommencer
            </button>
            <button type="button" className={quiet} onClick={() => void restartGame(true)}>
              Recommencer sans chrono
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-3 text-lavender">
            Jauge de l’Oubli{NB}: <strong className="text-white">{view.noTimer ? `${meter}${NB}% (sans chrono)` : `${meter}${NB}%`}</strong> · défis résolus{NB}:{" "}
            {solvedCount(view.stage)}/3
          </p>
          {state === "locked" ? (
            <p role="status" className="mt-4 rounded-xl bg-panel p-4 text-lavender">
              <Icon name="cadenas" className="mr-2 text-mist" />
              Verrouillé pour l’instant. Commencez par <strong className="text-white">{EQUIPMENT[nextStep(view.stage)].name}</strong>.
            </p>
          ) : (
            <button type="button" className={`${primary} mt-4`} onClick={() => setUsing(true)} autoFocus data-track="3D : cyber, utiliser">
              {state === "solved" ? "Revoir" : CYBER_OBJECTS[id].verb}
            </button>
          )}
        </>
      )}
      <p className="mt-6 text-sm text-mist">
        La salle complète, en grand, avec son mur d’écrans et son horloge{NB}:{" "}
        <Link href={ROOM_PATH} className="font-semibold text-white underline underline-offset-4">
          Cyber Escape Challenge
        </Link>
        .
      </p>

      {/* The equipment opens over the whole page, outside the panel (whose entrance animation would hold it). */}
      {using &&
        createPortal(
          <div className={styles.root}>
            {id === "web" && <Workstation view={view} state={state} onClose={close} reduced={false} />}
            {id === "wall" && <LockerGate view={view} state={state} onClose={close} onKey={close} reduced={false} />}
            {id === "forensics" && <ForensicStation view={view} state={state} onClose={close} onWall={close} />}
            {id === "network" && <ServerRack view={view} state={state} onClose={close} />}
            {id === "door" && <ExitDoor view={view} state={state} onClose={close} />}
          </div>,
          document.body,
        )}
    </aside>
  );
}
