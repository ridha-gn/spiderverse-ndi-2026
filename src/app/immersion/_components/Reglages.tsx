"use client";

import { useEffect, useRef } from "react";
import { clientLogger } from "@/lib/logger/client";
import type { AudioSettings } from "../_three/sound";

// The visitor's settings for the immersive visit: sound volumes and how fast
// the view turns. Kept in the browser only (localStorage), like the souvenirs.

export type Settings = AudioSettings & {
  /** 1 = default speed of the mouse or the finger; 0.5 = half as fast. */
  sensitivity: number;
};

export const DEFAULT_SETTINGS: Settings = { muted: false, master: 0.8, ambience: 0.7, effects: 0.8, sensitivity: 1 };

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
  className?: string;
};

const percent = (value: number) => `${Math.round(value * 100)} %`;

/** The « Réglages » panel: sound on or off, three volumes, and the speed of the view. */
export function Reglages({ settings, touch, onChange, onClose, className = "" }: Props) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.querySelector("button")?.focus({ preventScroll: true });
  }, []);

  const slider = (key: "master" | "ambience" | "effects" | "sensitivity", label: string, min: number, max: number, step: number) => {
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
      {slider("ambience", "Ambiance des salles", 0, 1, 0.05)}
      {slider("effects", "Effets : pas, vitrines, portes", 0, 1, 0.05)}
      {slider("sensitivity", touch ? "Vitesse du regard (doigt)" : "Sensibilité de la souris", 0.4, 2, 0.1)}

      <p className="mt-3 border-t border-white/15 pt-3 text-xs leading-relaxed text-lavender">
        Tous les sons du musée sont fabriqués par l’équipe avec un synthétiseur. Ce sont des évocations
        artistiques&nbsp;: ni des enregistrements réels, ni des données scientifiques.
      </p>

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
