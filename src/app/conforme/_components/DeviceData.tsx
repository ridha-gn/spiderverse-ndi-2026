"use client";

// « Conforme by design »: « Vos données sur cet appareil ». Shows, from the browser itself, which of the
// site's items are stored on this device, lets the visitor erase them one by one or all at once, and holds
// the switch that stops the audience counting. Nothing here is sent anywhere.

import { useCallback, useEffect, useState } from "react";
import { OPT_OUT_KEY } from "../_lib/audience";
import { STORAGE, type StorageItem } from "../_lib/legal";

const NB = " ";

type Presence = Record<string, boolean>;

function storeOf(item: StorageItem): Storage | null {
  try {
    if (item.kind === "localStorage") return window.localStorage;
    if (item.kind === "sessionStorage") return window.sessionStorage;
  } catch {
    // Storage disabled: nothing can be stored either.
  }
  return null;
}

function readPresence(): Presence {
  const presence: Presence = {};
  for (const item of STORAGE) presence[item.key] = storeOf(item)?.getItem(item.key) != null;
  return presence;
}

export function DeviceData() {
  const [presence, setPresence] = useState<Presence | null>(null);
  const [optOut, setOptOut] = useState(false);
  const [browserSignal, setBrowserSignal] = useState(false);
  const [status, setStatus] = useState("");

  const refresh = useCallback(() => {
    setPresence(readPresence());
    try {
      setOptOut(window.localStorage.getItem(OPT_OUT_KEY) === "1");
    } catch {
      setOptOut(false);
    }
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    setBrowserSignal(nav.globalPrivacyControl === true || nav.doNotTrack === "1");
  }, []);

  useEffect(() => {
    // The device's storage is only known in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, [refresh]);

  const erase = (item: StorageItem) => {
    storeOf(item)?.removeItem(item.key);
    setStatus(`«${NB}${item.key}${NB}» effacé de cet appareil.`);
    refresh();
  };

  const eraseAll = () => {
    for (const item of STORAGE) if (item.key !== OPT_OUT_KEY) storeOf(item)?.removeItem(item.key);
    setStatus("Tout ce que le site gardait sur cet appareil est effacé (sauf votre choix sur les statistiques).");
    refresh();
  };

  const toggleCounting = (refuse: boolean) => {
    try {
      if (refuse) window.localStorage.setItem(OPT_OUT_KEY, "1");
      else window.localStorage.removeItem(OPT_OUT_KEY);
      setStatus(refuse ? "C’est noté : vos visites ne seront plus comptées sur cet appareil." : "Vos visites seront de nouveau comptées, sans cookie ni identifiant.");
    } catch {
      setStatus("Votre navigateur ne permet pas d’enregistrer ce choix.");
    }
    refresh();
  };

  const browserItems = STORAGE.filter((item) => item.kind !== "cookie");
  const stored = presence ? browserItems.filter((item) => presence[item.key]) : [];

  return (
    <div className="mt-4 rounded-xl border border-line bg-surface p-4">
      <fieldset>
        <legend className="font-semibold">Mesure d’audience</legend>
        <label className="mt-2 flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-5" checked={optOut || browserSignal} disabled={browserSignal} onChange={(e) => toggleCounting(e.target.checked)} />
          Ne pas compter mes visites sur cet appareil
        </label>
        {browserSignal && (
          <p className="text-sm text-ink-muted">
            Votre navigateur demande déjà aux sites de ne pas vous suivre (Global Privacy Control ou «{NB}Do Not Track{NB}»){NB}: nous le respectons, vos
            visites ne sont pas comptées.
          </p>
        )}
      </fieldset>

      <h3 className="mt-5 font-semibold">Ce que le site garde sur cet appareil</h3>
      {presence === null ? (
        <p className="mt-2 text-sm text-ink-muted">Lecture de votre navigateur…</p>
      ) : stored.length === 0 ? (
        <p className="mt-2 text-sm">Rien pour le moment.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {stored.map((item) => (
            <li key={item.key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-3">
              <span className="min-w-0 flex-1">
                <span className="block text-sm">{item.what}</span>
                <code className="text-xs text-ink-muted">{item.key}</code>
              </span>
              <button type="button" onClick={() => erase(item)} className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-medium hover:bg-surface">
                Effacer<span className="sr-only"> {item.key}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {stored.length > 0 && (
        <button type="button" onClick={eraseAll} className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary-700">
          Tout effacer
        </button>
      )}
      <p className="mt-3 text-sm text-ink-muted">
        Le cookie de partie du jeu Cyber Escape n’est pas lisible par cette page (il est protégé contre les scripts){NB}: il expire au bout de 7{NB}jours
        sans jouer, et vous pouvez l’effacer à tout moment depuis les réglages de votre navigateur.
      </p>
      <p role="status" className="mt-2 min-h-5 text-sm font-medium">
        {status}
      </p>
    </div>
  );
}
