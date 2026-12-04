"use client";

// « Cyber Escape Challenge »: the security room and everything around it. The briefing, then the room
// (in 3D, or in words), its HUD (the Oblivion Meter, the wall clock, sound, text mode, no-timer mode, the
// notebook), the equipment views, and the two endings. The server holds the game (a signed cookie):
// this component shows the last view it sent and lets the meter run down in between.

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { SecurityRoom3D } from "@/app/immersion/_components/SecurityRoom3D";
import {
  CHALLENGE,
  EQUIPMENT,
  JURY_QUERY,
  MISSION,
  RULES,
  STORY,
  equipmentState,
  minutes,
  nextStep,
  solvedCount,
  wallClock,
  type EquipmentId,
} from "../_lib/game";
import { juryShortcut, liveElapsed, liveMeter, refresh, restartGame, setPrefs, startGame, stopTimer, useEscape, usePrefs } from "../_lib/client";
import { ambience, play, setMuted } from "../_lib/sound";
import { LockerGate } from "./LockerGate";
import { Failure, Victory } from "./Endings";
import { ExitDoor } from "./ExitDoor";
import { ForensicStation } from "./ForensicStation";
import { RoomText, SHORTCUTS } from "./RoomText";
import { ServerRack } from "./ServerRack";
import { Workstation } from "./Workstation";
import { button, primaryButton } from "./EquipmentShell";
import { EvidencePanel, Objective } from "./Guide";
import styles from "./escape.module.css";

const NB = " ";
const noop = () => () => {};

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia("(prefers-reduced-motion: reduce)");
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

function useJuryLink(): boolean {
  return useSyncExternalStore(
    noop,
    () => new URLSearchParams(window.location.search).get(JURY_QUERY.name) === JURY_QUERY.value,
    () => false,
  );
}

/** A clock for the HUD: a tick per second while the room is open. */
function useNow(running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  return now;
}

export function EscapeRoom({ museum }: { museum: number }) {
  const { view, at, loaded, busy, error } = useEscape();
  const prefs = usePrefs();
  const reduced = useReducedMotion();
  const juryLink = useJuryLink();
  const [open, setOpen] = useState<EquipmentId | null>(null);
  const [notice, setNotice] = useState("");
  const [notebook, setNotebook] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);

  const playing = view.started && !view.failed && !view.stage.exit;
  const now = useNow(playing);
  const meter = playing ? liveMeter(view, at, now) : view.meter;
  const elapsed = playing ? liveElapsed(view, at, now) : view.elapsed;
  const level = meter <= RULES.glitchBelow ? "glitch" : meter <= RULES.blurBelow ? "blur" : "calm";

  // The game as the server knows it, once on arrival.
  useEffect(() => {
    void refresh();
  }, []);

  // The meter reached zero here: the server decides whether the night is lost.
  useEffect(() => {
    if (playing && !view.noTimer && meter <= 0) void refresh();
  }, [playing, view.noTimer, meter]);

  // Sound: the fans' hum while playing, the alarm under 20 %.
  useEffect(() => setMuted(prefs.muted), [prefs.muted]);
  useEffect(() => {
    ambience(playing && !prefs.muted);
    return () => ambience(false);
  }, [playing, prefs.muted]);
  const alarmOn = playing && level === "glitch";
  useEffect(() => {
    if (!alarmOn) return;
    play("alarm");
    const timer = window.setInterval(() => play("alarm"), 8000);
    return () => window.clearInterval(timer);
  }, [alarmOn]);

  const tryOpen = useCallback(
    (id: EquipmentId) => {
      const state = equipmentState(view.stage, id);
      if (state === "locked") {
        play("error");
        const first = EQUIPMENT[nextStep(view.stage)];
        setNotice(`${EQUIPMENT[id].name}${NB}: verrouillé. Commencez par «${NB}${first.name}${NB}».`);
        return;
      }
      setNotice("");
      setOpen(id);
    },
    [view.stage],
  );
  const close = useCallback(() => setOpen(null), []);

  // Keyboard: 1 to 5 open the equipment, M the sound, T the text mode, C the notebook.
  useEffect(() => {
    if (!playing || open) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || event.ctrlKey || event.metaKey || event.altKey) return;
      const index = Number(event.key) - 1;
      if (Number.isInteger(index) && SHORTCUTS[index]) tryOpen(SHORTCUTS[index]);
      else if (event.key === "m" || event.key === "M") setPrefs({ muted: !prefs.muted });
      else if (event.key === "t" || event.key === "T") setPrefs({ textMode: !prefs.textMode });
      else if (event.key === "c" || event.key === "C") setNotebook((n) => !n);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, open, prefs.muted, prefs.textMode, tryOpen]);

  const rootClass = `${styles.root} ${level === "glitch" ? styles.glitch : level === "blur" ? styles.blur : ""} min-h-dvh`;

  if (!loaded) {
    return (
      <div className={`${rootClass} flex items-center justify-center`}>
        <p role="status" className="text-[#9cc4bc]">
          Connexion à la salle de sécurité…
        </p>
      </div>
    );
  }

  if (!view.started) {
    return (
      <div className={rootClass}>
        <Briefing juryLink={juryLink} busy={busy} error={error} noTimer={prefs.noTimer} textMode={prefs.textMode} />
      </div>
    );
  }

  if (view.stage.exit) {
    return (
      <div className={rootClass}>
        <h1 className="sr-only">{CHALLENGE}</h1>
        <Victory view={view} museum={museum} />
      </div>
    );
  }

  if (view.failed) {
    return (
      <div className={rootClass}>
        <h1 className="sr-only">{CHALLENGE}</h1>
        <Failure view={view} />
      </div>
    );
  }

  const state = open ? equipmentState(view.stage, open) : "locked";

  return (
    <div className={rootClass}>
      <header className="relative z-30 border-b border-[#1c3a44] bg-[#05080d]/95 backdrop-blur sm:sticky sm:top-0">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-2 px-3 py-2">
          <h1 className="font-bold">
            <span className="text-[#2dd4bf]">{CHALLENGE}</span> <span className="hidden text-[#9cc4bc] sm:inline">· {MISSION}</span>
          </h1>
          <Meter value={meter} noTimer={view.noTimer} />
          <p className={`${styles.fade} font-mono text-lg tabular-nums`} aria-label={`Horloge de la salle${NB}: ${wallClock(elapsed)}`}>
            <span aria-hidden="true">🕑</span> {wallClock(elapsed)}
          </p>
          <p className="text-sm text-[#9cc4bc]">
            Défis{NB}: <strong className="text-[#e6fffb]">{solvedCount(view.stage)}/3</strong>
          </p>
          <div className="ml-auto flex flex-wrap gap-2">
            <button type="button" className={button} aria-pressed={!prefs.muted} onClick={() => setPrefs({ muted: !prefs.muted })} aria-keyshortcuts="M">
              {prefs.muted ? "🔇 Son coupé" : "🔊 Son"}
            </button>
            <button type="button" className={button} aria-pressed={prefs.textMode} onClick={() => setPrefs({ textMode: !prefs.textMode })} aria-keyshortcuts="T">
              Mode texte
            </button>
            <button type="button" className={button} aria-expanded={notebook} onClick={() => setNotebook((n) => !n)} aria-keyshortcuts="C">
              Carnet
            </button>
            {!view.noTimer && (
              <button type="button" className={button} onClick={() => void stopTimer()} title="La jauge s’arrête ; le temps ne compte plus au score.">
                Sans chrono
              </button>
            )}
            <button type="button" className={button} onClick={() => setConfirmRestart(true)}>
              Recommencer
            </button>
            <Link href="/salles" className={button}>
              Quitter
            </Link>
          </div>
        </div>
        {view.started && (
          <div className="mx-auto flex max-w-7xl flex-wrap items-start gap-x-4 gap-y-2 px-3 pb-2">
            <Objective view={view} className="min-w-[16rem] flex-1 self-center" />
            <EvidencePanel evidence={view.evidence} className="py-1.5" />
          </div>
        )}
        {confirmRestart && (
          <div role="alertdialog" aria-labelledby="recommencer" className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-3 pb-3">
            <p id="recommencer" className="font-bold text-[#fbbf24]">
              Recommencer la nuit depuis le début{NB}? La progression de cette partie sera perdue.
            </p>
            <button
              type="button"
              className={primaryButton}
              onClick={() => {
                setConfirmRestart(false);
                setOpen(null);
                void restartGame(view.noTimer);
              }}
              autoFocus
            >
              Oui, recommencer
            </button>
            <button type="button" className={button} onClick={() => setConfirmRestart(false)}>
              Non
            </button>
          </div>
        )}
        {(notice || error) && (
          <p role="status" className="mx-auto max-w-7xl px-3 pb-2 text-sm font-bold text-[#ff8a80]">
            {notice || error}
          </p>
        )}
      </header>

      <div id="salle" className="relative">
        {prefs.textMode ? (
          <RoomText stage={view.stage} meter={meter} onOpen={tryOpen} full />
        ) : (
          <>
            <SecurityRoom3D meter={meter} elapsed={elapsed} stage={view.stage} reduced={reduced} paused={open !== null} onOpen={tryOpen} onUnavailable={() => setPrefs({ textMode: true })} />
            <p className={`${styles.fade} mx-auto max-w-7xl px-3 pt-2 text-sm text-[#9cc4bc]`}>
              Marchez avec les flèches ou ZQSD, visez un objet et appuyez sur E (ou cliquez dessus){NB}; tout se touche, même le décor. Touches 1 à 5{NB}: les équipements. Prochaine étape{NB}:{" "}
              <strong className="text-[#e6fffb]">{EQUIPMENT[nextStep(view.stage)].name}</strong>.
            </p>
            <RoomText stage={view.stage} meter={meter} onOpen={tryOpen} full={false} />
          </>
        )}
        {view.noTimer && <p className="mx-auto max-w-7xl px-3 pb-4 text-sm text-[#9cc4bc]">Mode sans chrono{NB}: la jauge ne baisse plus qu’avec les erreurs.</p>}
      </div>

      {notebook && <Notebook text={prefs.notebook} onClose={() => setNotebook(false)} />}

      {open === "web" && <Workstation view={view} state={state} onClose={close} reduced={reduced} />}
      {open === "wall" && <LockerGate view={view} state={state} onClose={close} onKey={() => setOpen("forensics")} reduced={reduced} />}
      {open === "forensics" && <ForensicStation view={view} state={state} onClose={close} onWall={() => setOpen("wall")} />}
      {open === "network" && <ServerRack view={view} state={state} onClose={close} />}
      {open === "door" && <ExitDoor view={view} state={state} onClose={close} />}
    </div>
  );
}

function Meter({ value, noTimer }: { value: number; noTimer: boolean }) {
  const shown = Math.max(0, Math.round(value));
  const colour = value <= RULES.glitchBelow ? "#ff6b5e" : value <= RULES.blurBelow ? "#fbbf24" : "#2dd4bf";
  const left = (value / 100) * RULES.duration;
  return (
    <div className="flex min-w-[16.5rem] flex-1 items-center gap-2 sm:max-w-sm">
      <span id="jauge" className="shrink-0 text-sm font-bold">
        Jauge de l’Oubli
      </span>
      <div
        role="meter"
        aria-labelledby="jauge"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={shown}
        aria-valuetext={`${shown}${NB}%${noTimer ? ", sans chrono" : `, environ ${minutes(left)} restantes`}`}
        className="h-3 min-w-16 flex-1 overflow-hidden rounded-full bg-[#1c2a38]"
      >
        <div className="h-full rounded-full transition-[width] duration-1000" style={{ width: `${value}%`, background: colour, boxShadow: `0 0 10px ${colour}` }} />
      </div>
      <span className="w-12 shrink-0 text-right font-mono tabular-nums" style={{ color: colour }} aria-hidden="true">
        {shown}{NB}%
      </span>
    </div>
  );
}

function Notebook({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <aside aria-labelledby="carnet" className={`${styles.enter} fixed bottom-3 right-3 z-40 w-[min(24rem,calc(100vw-1.5rem))] rounded-xl border border-[#2dd4bf]/60 bg-[#0b141b] p-3 shadow-2xl`}>
      <div className="flex items-center justify-between">
        <h2 id="carnet" className="font-bold text-[#2dd4bf]">
          Carnet de l’Archiviste
        </h2>
        <button type="button" onClick={onClose} className="min-h-11 px-3 text-[#9cc4bc] hover:text-white" aria-label="Fermer le carnet">
          ✕
        </button>
      </div>
      <label htmlFor="carnet-texte" className="sr-only">
        Vos notes
      </label>
      <textarea
        id="carnet-texte"
        value={text}
        onChange={(e) => setPrefs({ notebook: e.target.value.slice(0, 4000) })}
        rows={8}
        placeholder="Adresses, noms, mots de passe trouvés… Gardé dans ce navigateur seulement."
        className="mt-2 w-full rounded-lg border border-[#1c3a44] bg-[#05080d] p-2 font-mono text-sm text-[#e6fffb]"
        autoFocus
      />
    </aside>
  );
}

function Briefing({ juryLink, busy, error, noTimer, textMode }: { juryLink: boolean; busy: boolean; error: string | null; noTimer: boolean; textMode: boolean }) {
  const [dismissed, setDismissed] = useState(false);
  const forgetJury = () => {
    setDismissed(true);
    const url = new URL(window.location.href);
    url.searchParams.delete(JURY_QUERY.name);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  };
  return (
    <section aria-labelledby="briefing" className={`${styles.enter} mx-auto max-w-4xl px-4 py-10 sm:py-16`}>
      <p className="text-sm font-bold uppercase tracking-widest text-[#ff6b5e]">
        <span aria-hidden="true" className={`${styles.led} ${styles.blink} mr-2 align-middle text-[#ff6b5e]`} />
        Alerte · {CHALLENGE}
      </p>
      <h1 id="briefing" className="mt-2 font-display text-4xl font-extrabold sm:text-6xl">
        {MISSION}
      </h1>
      <p className="mt-4 text-lg text-[#cdeee8]">{STORY.pitch}</p>
      <div className="mt-6 space-y-2 border-l-2 border-[#2dd4bf] pl-4 text-[#e6fffb]">
        {STORY.intro.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <ul className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
        <li className="rounded-xl border border-[#1c3a44] bg-[#0b141b] p-3">
          <strong className="text-[#2dd4bf]">3 défis</strong> · sécurité web, investigation numérique, sécurité réseau. Chacun ouvre le suivant.
        </li>
        <li className="rounded-xl border border-[#1c3a44] bg-[#0b141b] p-3">
          <strong className="text-[#2dd4bf]">Jauge de l’Oubli</strong> · {Math.round(RULES.duration / 60)}{NB}minutes, −{RULES.wrongPenalty}{NB}% par erreur. À 0{NB}%, la nuit est perdue.
        </li>
        <li className="rounded-xl border border-[#1c3a44] bg-[#0b141b] p-3">
          <strong className="text-[#2dd4bf]">3 indices par défi</strong> · gratuits, du plus vague au plus précis. Score = temps restant + {RULES.challengeBonus}{NB}points par défi.
        </li>
      </ul>
      <p className="mt-4 text-sm text-[#9cc4bc]">{STORY.fiction}</p>

      <fieldset className="mt-6 space-y-2">
        <legend className="font-bold">Avant d’entrer</legend>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" checked={noTimer} onChange={(e) => setPrefs({ noTimer: e.target.checked })} className="h-5 w-5 accent-[#2dd4bf]" />
          Jouer sans chrono (la jauge ne baisse qu’avec les erreurs, pas de points de temps)
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" checked={textMode} onChange={(e) => setPrefs({ textMode: e.target.checked })} className="h-5 w-5 accent-[#2dd4bf]" />
          Mode texte (la salle décrite en mots, sans 3D)
        </label>
      </fieldset>

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          className={`${primaryButton} min-h-12 px-6 text-lg`}
          disabled={busy}
          onClick={() => {
            play("boot");
            void startGame(noTimer);
          }}
          data-track="cyber : entrer dans la salle"
        >
          Entrer dans la salle de sécurité
        </button>
        <Link href="/salles" className={button}>
          Retour au musée
        </Link>
      </div>
      {error && (
        <p role="alert" className="mt-4 font-bold text-[#ff8a80]">
          {error}
        </p>
      )}

      {juryLink && !dismissed && (
        <section aria-labelledby="jury" className="mt-8 rounded-xl border-2 border-[#fbbf24] bg-[#1d1606] p-4">
          <h2 id="jury" className="font-bold text-[#fde68a]">
            Parcours jury
          </h2>
          <p className="mt-1 text-sm text-[#e8d9b0]">
            Vous venez du guide de résolution. Ce raccourci ouvre les trois défis, sans chrono et sans score, dans ce navigateur seulement. Le code d’arrêt se lit
            ensuite dans les journaux du pare-feu, et la porte de sortie reste à ouvrir.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              className={primaryButton}
              onClick={() => {
                forgetJury();
                void juryShortcut();
              }}
              data-track="cyber : raccourci jury"
            >
              Ouvrir les trois défis
            </button>
            <button type="button" className={button} onClick={forgetJury}>
              Non, jouer normalement
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
