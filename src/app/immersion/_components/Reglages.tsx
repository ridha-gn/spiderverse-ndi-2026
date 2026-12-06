"use client";

import { useEffect, useRef, useState } from "react";
import { clientLogger } from "@/lib/logger/client";
import type { AudioSettings } from "../_three/sound";
import type { Visitor } from "../_lib/visitor";

// The visitor's settings for the immersive visit: sound volumes and how fast
// the view turns. Kept in the browser only (localStorage), like the souvenirs.

export type Settings = AudioSettings & {
  /** 1 = default speed of the mouse or the finger; 0.5 = half as fast. */
  sensitivity: number;
  /** Volume of the narrator's voice (descriptions, welcomes). At 0 only the subtitles are left. */
  voice: number;
  /** Is the short welcome said when the visitor walks into a room? */
  welcomes: boolean;
};

export const DEFAULT_SETTINGS: Settings = { muted: false, master: 0.8, ambience: 0.7, effects: 0.8, sensitivity: 1, voice: 0.9, welcomes: true };

const KEY = "musee-3d-reglages-v1";
const COMPONENT = "Musée · Immersion";

const between = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

export function loadSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const stored = JSON.parse(raw) as Partial<Record<keyof Settings, unknown>>;
    return {
      muted: stored.muted === true,
      master: between(stored.master, 0, 1, DEFAULT_SETTINGS.master),
      ambience: between(stored.ambience, 0, 1, DEFAULT_SETTINGS.ambience),
      effects: between(stored.effects, 0, 1, DEFAULT_SETTINGS.effects),
      sensitivity: between(stored.sensitivity, 0.4, 2, DEFAULT_SETTINGS.sensitivity),
      voice: between(stored.voice, 0, 1, DEFAULT_SETTINGS.voice),
      welcomes: stored.welcomes !== false,
    };
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "lecture des réglages" });
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: Settings): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings));
  } catch (error) {
    clientLogger.exception(COMPONENT, error, { step: "écriture des réglages" });
  }
}

type Props = {
  settings: Settings;
  touch: boolean;
  onChange: (next: Settings) => void;
  onClose: () => void;
  /** Opens « Aide et commandes ». */
  onHelp: () => void;
  /** The visitor's own badge, when the register knows them. */
  visitor: Visitor | null;
  /** The badge's level, the counted rooms visited (out of 10) and the MVP card: a guest's too. */
  progress: { level: number; rooms: number; mvp: boolean };
  /** Deletes the visitor's profile from the register and this device: false when it could not be done. */
  onDeleteProfile: () => Promise<boolean>;
  className?: string;
};

const percent = (value: number) => `${Math.round(value * 100)} %`;

/** How loud the narrator speaks: nothing when the sound is cut, otherwise its own volume under the general one. */
export const voiceVolume = (settings: Settings): number => (settings.muted ? 0 : settings.master * settings.voice);

/** The « Réglages » panel: sound on or off, the volumes (voice, atmosphere, effects), and the speed of the view. */
export function Reglages({ settings, touch, onChange, onClose, onHelp, visitor, progress, onDeleteProfile, className = "" }: Props) {
  const box = useRef<HTMLDivElement>(null);
  /** « Supprimer mon profil »: asking to confirm, deleting, or what came of it. */
  const [removal, setRemoval] = useState<"idle" | "confirm" | "busy" | "done" | "failed">("idle");

  useEffect(() => {
    box.current?.querySelector("button")?.focus({ preventScroll: true });
  }, []);

  const slider = (key: "master" | "voice" | "ambience" | "effects" | "sensitivity", label: string, min: number, max: number, step: number) => {
    const value = settings[key];
    const shown = key === "sensitivity" ? `× ${value.toFixed(1).replace(".", ",")}` : percent(value);
    return (
      <label className="mt-3 block text-sm">
        <span className="flex justify-between gap-3">
          <span className="font-semibold">{label}</span>
          <span className="tabular-nums text-lavender">{shown}</span>
        </span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={shown}
          onChange={(event) => onChange({ ...settings, [key]: Number(event.target.value) })}
          className="mt-1 h-8 w-full accent-[#a5b4fc]"
        />
      </label>
    );
  };

  return (
    <div
      ref={box}
      role="dialog"
      aria-label="Réglages"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onClose();
        }
      }}
      className={`w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border border-white/15 bg-[#10132a] p-4 text-white shadow-2xl ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold">Réglages</h2>
        <button
          type="button"
          onClick={onClose}
          data-track="3D : fermer les réglages"
          className="min-h-11 rounded-lg px-3 text-sm font-semibold hover:bg-white/10"
        >
          Fermer
        </button>
      </div>

      <button
        type="button"
        aria-pressed={settings.muted}
        onClick={() => onChange({ ...settings, muted: !settings.muted })}
        data-track={`3D : son ${settings.muted ? "rétabli" : "coupé"}`}
        className={`mt-2 flex min-h-11 w-full items-center justify-between rounded-xl border-2 px-4 text-sm font-semibold ${
          settings.muted ? "border-white bg-white text-ink" : "border-white/40 hover:bg-white/10"
        }`}
      >
        <span>{settings.muted ? "Son coupé" : "Couper le son"}</span>
        {!touch && <kbd className="rounded bg-black/20 px-1.5 py-0.5 font-sans text-xs">N</kbd>}
      </button>

      {slider("master", "Volume général", 0, 1, 0.05)}
      {slider("voice", "Voix : descriptions et accueil", 0, 1, 0.05)}
      {slider("ambience", "Ambiance des salles", 0, 1, 0.05)}
      {slider("effects", "Effets : pas, vitrines, portes", 0, 1, 0.05)}
      {slider("sensitivity", touch ? "Vitesse du regard (doigt)" : "Sensibilité de la souris", 0.4, 2, 0.1)}

      <button
        type="button"
        role="switch"
        aria-checked={settings.welcomes}
        onClick={() => onChange({ ...settings, welcomes: !settings.welcomes })}
        data-track={`3D : accueil des salles ${settings.welcomes ? "désactivé" : "activé"}`}
        className="mt-3 flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border-2 border-white/40 px-4 text-left text-sm font-semibold hover:bg-white/10"
      >
        <span>Accueil parlé à l’entrée des salles</span>
        <span className="shrink-0 tabular-nums text-lavender">{settings.welcomes ? "Activé" : "Désactivé"}</span>
      </button>

      <p className="mt-3 border-t border-white/15 pt-3 text-xs leading-relaxed text-lavender">
        Tous les sons du musée sont fabriqués par l’équipe avec un synthétiseur. Ce sont des évocations
        artistiques&nbsp;: ni des enregistrements réels, ni des données scientifiques.
      </p>
      <p className="mt-2 text-xs leading-relaxed text-lavender">
        La voix est celle de votre appareil&nbsp;: elle lit les textes du musée tels qu’ils sont affichés, sans rien y
        ajouter. Les sous-titres restent visibles même sans le son.
      </p>

      <section aria-labelledby="reglages-badge" className="mt-3 border-t border-white/15 pt-3 text-sm">
        <h3 id="reglages-badge" className="font-semibold">
          Votre badge
        </h3>
        <p className="mt-1">
          <strong>Niveau&nbsp;{progress.level}</strong> · {progress.rooms} salle{progress.rooms > 1 ? "s" : ""} sur 10
          {progress.mvp && (
            <>
              {" · "}
              <strong className="text-[#fbe7a1]">Carte MVP</strong>
            </>
          )}
        </p>
        {(visitor || removal === "done") && (
          <>
            {visitor && (
              <>
                <p className="mt-1">
                  Au nom de <strong>{visitor.name}</strong>
                </p>
                <p className="mt-1 text-lavender">
                  Notez votre numéro : <strong className="font-mono tracking-wide text-white">{visitor.code}</strong>
                </p>
              </>
            )}
            {removal === "confirm" ? (
              <div role="alertdialog" aria-labelledby="reglages-supprimer" className="mt-2 rounded-xl border border-white/25 p-3">
                <p id="reglages-supprimer">Supprimer votre profil ? Votre badge et votre numéro seront effacés.</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    autoFocus
                    onClick={() => setRemoval("idle")}
                    className="min-h-11 flex-1 rounded-lg border-2 border-white/40 px-3 font-semibold hover:bg-white/10"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setRemoval("busy");
                      setRemoval((await onDeleteProfile()) ? "done" : "failed");
                    }}
                    data-track="3D : profil visiteur supprimé"
                    className="min-h-11 flex-1 rounded-lg bg-[#fca5a5] px-3 font-semibold text-ink hover:bg-[#fecaca]"
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ) : removal === "done" ? (
              <p role="status" className="mt-2 text-lavender">
                Votre profil a été supprimé.
              </p>
            ) : (
              <>
                <button
                  type="button"
                  disabled={removal === "busy"}
                  onClick={() => setRemoval("confirm")}
                  className="mt-2 flex min-h-11 w-full items-center justify-center rounded-xl border-2 border-white/40 px-4 font-semibold hover:bg-white/10 disabled:opacity-60"
                >
                  {removal === "busy" ? "Suppression…" : "Supprimer mon profil"}
                </button>
                {removal === "failed" && (
                  <p role="alert" className="mt-2 text-[#ffc65c]">
                    La suppression n’a pas abouti. Réessayez dans un moment.
                  </p>
                )}
              </>
            )}
          </>
        )}
      </section>

      <button
        type="button"
        onClick={onHelp}
        data-track="3D : aide et commandes"
        className="mt-3 flex min-h-11 w-full items-center justify-center rounded-xl border-2 border-white/40 px-4 text-sm font-semibold hover:bg-white/10"
      >
        Aide et commandes
      </button>

      {!touch && (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-white/15 pt-3 text-xs text-lavender">
          {[
            ["Z Q S D", "marcher (ou les flèches)"],
            ["Maj", "courir"],
            ["Espace", "sauter"],
            ["Ctrl ou C", "glisser en pleine course"],
            ["E", "examiner, entrer, revenir"],
            ["Échap", "libérer la souris"],
            ["F", "lampe torche"],
            ["V", "lumière UV"],
            ["X", "arrêter la voix"],
            ["P", "mode immersif"],
            ["H", "masquer ou afficher l’interface"],
          ].map(([key, action]) => (
            <div key={key} className="contents">
              <dt className="font-semibold text-white">{key}</dt>
              <dd>{action}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
