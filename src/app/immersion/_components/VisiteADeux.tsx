"use client";

// « Visiter à deux »: invite friends into the 3D museum and see each other walk through it. Loaded only when the
// visitor asks for it (the top bar's button) or opens a shared link (`/immersion?visite=K7QP`): a solo visit
// never loads this file, the presence loop or the companions' characters.
//
// The dialog creates a visit (a code, a link to copy) or joins one (after checking the code), asking for the first
// name shown above the visitor's head. Then the list of who is there stays in a corner, read out when someone
// comes or goes. Only presence is shared: each visitor keeps their own quest, badge and level, and hears only
// their own sounds and voices.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { clientLogger } from "@/lib/logger/client";
import type { MuseumApi } from "../_three/engine";
import { createDuoLink, type DuoChannel } from "../_lib/duo/duo-link";
import type { Companions } from "../_three/visite-avatars";
import { MAX_VISITORS, REFUSALS, checkVisitName, normaliseVisitCode, seatColour, visitLink, type Companion, type Pose } from "../_lib/visite";
import {
  createVisit,
  joinVisit,
  keepSession,
  keptSession,
  leaveVisit,
  startPresence,
  visitStatus,
  type PresenceLoop,
  type VisitSession,
} from "../_lib/visite-client";

type Step =
  | { kind: "checking" }
  | { kind: "name"; mode: "create" | "join"; count?: number }
  | { kind: "busy"; mode: "create" | "join" }
  | { kind: "refused"; message: string; mode: "create" | "join" }
  | { kind: "active" };

type Props = {
  api: MuseumApi;
  /** The code of the link the page was opened with (`?visite=`), or null when opened from the button. */
  linkCode: string | null;
  /** The dialog is shown (the list of visitors stays when it is closed). */
  open: boolean;
  /** The badge's name, offered as the first name. */
  defaultName: string;
  debug: boolean;
  /** Where the list of visitors goes: under the page's top bar (null while the interface is hidden, H). */
  rosterSlot: HTMLElement | null;
  onOpen(open: boolean): void;
  /** The visit is on (its code and how many are in it), or over (null: the page unmounts this). */
  onStatus(status: { code: string; count: number } | null): void;
  /** « Le Mur à deux »'s link over this visit (null when the visit ends): the page's arcade plays through it. */
  onDuoLink(link: DuoChannel | null): void;
};

type Seen = { seat: number; name: string };

/** The visit's code in the address, so that a reload keeps it; taken away when the visit ends. */
function setAddress(code: string | null) {
  const url = new URL(window.location.href);
  if (code) url.searchParams.set("visite", code);
  else url.searchParams.delete("visite");
  window.history.replaceState(window.history.state, "", url);
}

/** Where this visitor is, for the others. */
function poseOf(api: MuseumApi): Pose {
  const s = api.state();
  const moving = s.speed > 0.3;
  return {
    area: s.area,
    // At the wall's screen every visitor's eyes are at the centre; their characters stand side by side.
    x: s.seenX,
    y: s.height,
    z: s.z,
    yaw: s.yaw,
    walking: moving,
    running: moving && s.sprinting,
    sliding: s.sliding,
    light: s.light.on ? s.light.mode : "off",
  };
}

export function VisiteADeux({ api, linkCode, open, defaultName, debug, rosterSlot, onOpen, onStatus, onDuoLink }: Props) {
  /** The link's code as it should be written (null: no link, or a code that cannot be one). */
  const linked = normaliseVisitCode(linkCode);
  const [step, setStep] = useState<Step>(
    linkCode === null
      ? { kind: "name", mode: "create" }
      : linked
        ? { kind: "checking" }
        : { kind: "refused", message: REFUSALS.unknown, mode: "join" },
  );
  const [name, setName] = useState(defaultName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [session, setSession] = useState<VisitSession | null>(null);
  const [others, setOthers] = useState<Seen[]>([]);
  const [announce, setAnnounce] = useState("");
  const [copied, setCopied] = useState(false);
  const [trouble, setTrouble] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const loop = useRef<PresenceLoop | null>(null);
  const layer = useRef<{ companions: Companions; remove: () => void } | null>(null);
  const sessionRef = useRef<VisitSession | null>(null);
  const seenRef = useRef<Seen[]>([]);
  const rejoined = useRef(false);
  const callbacks = useRef({ onOpen, onStatus, onDuoLink });
  callbacks.current = { onOpen, onStatus, onDuoLink };

  /** Ends the shared visit on this device: the loop, the characters, the kept seat, the address. */
  function stopAll() {
    loop.current?.stop();
    loop.current = null;
    callbacks.current.onDuoLink(null);
    layer.current?.remove();
    layer.current?.companions.dispose();
    layer.current = null;
    sessionRef.current = null;
    setSession(null);
    keepSession(null);
    setAddress(null);
  }

  /** Who is there now: the companions heard from recently, announced when someone comes or goes. */
  function roster(companions: readonly Companion[]) {
    const now: Seen[] = companions.filter((c) => c.age < 8000).map(({ seat, name: n }) => ({ seat, name: n })).sort((a, b) => a.seat - b.seat);
    const before = seenRef.current;
    const key = (s: Seen) => `${s.seat}:${s.name}`;
    if (now.map(key).join() === before.map(key).join()) return;
    const came = now.filter((s) => !before.some((b) => key(b) === key(s)));
    const left = before.filter((s) => !now.some((n) => key(n) === key(s)));
    const words = [...came.map((s) => `${s.name} a rejoint la visite.`), ...left.map((s) => `${s.name} a quitté la visite.`)];
    if (words.length) setAnnounce(words.join(" "));
    seenRef.current = now;
    setOthers(now);
    const code = sessionRef.current?.code;
    if (code) callbacks.current.onStatus({ code, count: now.length + 1 });
  }

  async function start(next: VisitSession) {
    sessionRef.current = next;
    setSession(next);
    keepSession(next);
    setAddress(next.code);
    setStep({ kind: "active" });
    callbacks.current.onStatus({ code: next.code, count: seenRef.current.length + 1 });
    if (!layer.current) {
      try {
        const { buildCompanions } = await import("../_three/visite-avatars");
        if (!sessionRef.current) return;
        const companions = buildCompanions();
        layer.current = { companions, remove: api.addLayer(companions) };
        if (debug) (window as unknown as { __museeVisite?: unknown }).__museeVisite = { probe: () => companions.probe(), session: () => sessionRef.current };
      } catch (error) {
        clientLogger.exception("Musée · Visite à deux", error, { step: "chargement des personnages" });
      }
    }
    loop.current?.stop();
    const duo = createDuoLink({ me: next.seat, myName: next.name, local: () => performance.now() });
    callbacks.current.onDuoLink(duo);
    loop.current = startPresence({
      session: next,
      duo,
      pose: () => poseOf(api),
      heard: (companions, receivedAt) => {
        layer.current?.companions.heard(companions, receivedAt);
        roster(companions);
      },
      trouble: setTrouble,
      ended: (reason, message) => {
        loop.current = null;
        // The page was reloaded (its seat was let go as it closed): take a seat again, once, with the same name.
        if (reason === "gone" && !rejoined.current) {
          rejoined.current = true;
          void joinVisit(next.code, next.name).then((reply) => {
            if (reply.ok) void start(reply.session);
            else end(reply.error);
          });
          return;
        }
        end(message);
      },
    });
  }

  /** The visit is over for this visitor (refused, expired): the dialog says why, and offers to go on alone. */
  function end(message: string) {
    stopAll();
    seenRef.current = [];
    setOthers([]);
    setStep({ kind: "refused", message, mode: "join" });
    callbacks.current.onOpen(true);
  }

  // A shared link: the seat this tab already holds (a reload), or the code checked before asking for a name.
  useEffect(() => {
    if (!linked) return;
    const kept = keptSession(linked);
    if (kept) {
      rejoined.current = false;
      void start(kept);
      callbacks.current.onOpen(false);
      return;
    }
    let live = true;
    void visitStatus(linked).then((reply) => {
      if (!live) return;
      if (reply.ok) setStep({ kind: "name", mode: "join", count: reply.count });
      else setStep({ kind: "refused", message: reply.error, mode: "join" });
    });
    return () => {
      live = false;
    };
    // Once, for the link the page was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkCode]);

  // Closing the tab lets the seat go at once; unmounting stops everything.
  useEffect(() => {
    const onHide = () => {
      if (sessionRef.current) leaveVisit(sessionRef.current, true);
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      loop.current?.stop();
      layer.current?.remove();
      layer.current?.companions.dispose();
    };
  }, []);

  // The focus goes into the dialog when it opens, and back to what had it when it closes.
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const first = field.current ?? box.current?.querySelector<HTMLElement>("button, input");
    first?.focus({ preventScroll: true });
    return () => {
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, [open, step.kind]);

  async function submit(mode: "create" | "join") {
    const checked = checkVisitName(name);
    if (!checked.ok) {
      setNameError(checked.error);
      field.current?.focus();
      return;
    }
    setNameError(null);
    setStep({ kind: "busy", mode });
    const reply = mode === "create" ? await createVisit(checked.name) : await joinVisit(linked ?? "", checked.name);
    if (!reply.ok) {
      setStep({ kind: "refused", message: reply.error, mode });
      return;
    }
    rejoined.current = false;
    await start(reply.session);
    if (mode === "join") callbacks.current.onOpen(false);
  }

  /** « Visiter seul »: no shared visit at all; the page forgets this component. */
  function alone() {
    if (sessionRef.current) leaveVisit(sessionRef.current);
    stopAll();
    callbacks.current.onOpen(false);
    callbacks.current.onStatus(null);
  }

  /** Closes the dialog: the visit goes on if there is one, otherwise it is as if nothing had been asked. */
  function close() {
    if (sessionRef.current) callbacks.current.onOpen(false);
    else alone();
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch (error) {
      // No clipboard (an old browser, a refused permission): the link is selected, ready for Ctrl+C.
      clientLogger.warn("Musée · Visite à deux", "Copie du lien impossible", { error: error instanceof Error ? error.message : String(error) });
      const input = box.current?.querySelector<HTMLInputElement>("#visite-lien");
      input?.focus();
      input?.select();
    }
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    // The focus stays in the dialog.
    if (event.key === "Tab" && box.current) {
      const items = [...box.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled])")];
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next = at === -1 ? 0 : (at + (event.shiftKey ? -1 : 1) + items.length) % items.length;
      event.preventDefault();
      items[next]?.focus();
    }
  }

  const code = session?.code ?? linked ?? "";
  const link = session ? visitLink(window.location.origin, session.code) : "";
  const mine = session ? seatColour(session.seat) : null;
  const primary = "min-h-11 rounded-xl bg-ink px-4 font-semibold text-white hover:bg-ink/85 disabled:opacity-60";
  const secondary = "min-h-11 rounded-xl border-2 border-ink px-4 font-semibold hover:bg-surface";

  return (
    <>
      {/* Who is in the visit, under the top bar (also while the dialog is closed). */}
      {session &&
        rosterSlot &&
        createPortal(
          <div className="pointer-events-auto max-w-full rounded-xl bg-black/60 px-3 py-2 text-sm text-white">
            <button
              type="button"
              onClick={() => callbacks.current.onOpen(true)}
              aria-haspopup="dialog"
              data-track="3D : visite à deux (liste)"
              className="flex min-h-11 w-full items-center gap-2 text-left font-semibold"
            >
              <span>Visite à deux · {session.code}</span>
              <span className="ml-auto text-white/80">
                {others.length + 1}/{MAX_VISITORS}
              </span>
            </button>
            <ul className="space-y-1 pb-1" aria-label="Visiteurs de la visite">
              <li className="flex items-center gap-2">
                <span aria-hidden="true" className="inline-block size-3 rounded-full" style={{ background: mine?.hex }} />
                {session.name} <span className="text-white/75">(vous)</span>
              </li>
              {others.map((o) => (
                <li key={o.seat} className="flex items-center gap-2">
                  <span aria-hidden="true" className="inline-block size-3 rounded-full" style={{ background: seatColour(o.seat).hex }} />
                  {o.name}
                </li>
              ))}
              {others.length === 0 && <li className="text-white/75">En attente de vos amis…</li>}
            </ul>
            {trouble && <p className="text-amber-300">Connexion perdue : nouvel essai…</p>}
          </div>,
          rosterSlot,
        )}
      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="visite-titre"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#03040a]/75 p-3 sm:p-4"
          onKeyDown={onKeyDown}
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div ref={box} className="panel-in max-h-full w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 text-ink shadow-2xl sm:p-7">
            {step.kind === "checking" && (
              <>
                <h2 id="visite-titre" className="font-display text-2xl font-extrabold">
                  Visite à deux
                </h2>
                <p className="mt-3 text-ink/80" role="status">
                  Je vérifie le code {code}…
                </p>
              </>
            )}

            {(step.kind === "name" || step.kind === "busy") && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void submit(step.mode);
                }}
              >
                <h2 id="visite-titre" className="font-display text-2xl font-extrabold">
                  {step.mode === "create" ? "Visiter à deux" : `Rejoindre la visite ${code}`}
                </h2>
                <p className="mt-3 text-ink/80">
                  {step.mode === "create"
                    ? `Créez une visite, puis envoyez son lien à vos amis (jusqu’à ${MAX_VISITORS} visiteurs). Vous vous verrez marcher dans le musée.`
                    : step.kind === "name" && step.count
                      ? `${step.count === 1 ? "Une personne s’y promène" : `${step.count} personnes s’y promènent`} déjà. Vous allez vous voir marcher dans le musée.`
                      : "Vous allez vous voir marcher dans le musée."}{" "}
                  Chacun garde sa quête, son badge et son niveau.
                </p>
                <label htmlFor="visite-prenom" className="mt-4 block font-semibold">
                  Votre prénom, affiché au-dessus de votre personnage
                </label>
                <input
                  ref={field}
                  id="visite-prenom"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="given-name"
                  maxLength={40}
                  aria-invalid={nameError ? true : undefined}
                  aria-describedby={nameError ? "visite-erreur" : undefined}
                  className="mt-1 min-h-11 w-full rounded-xl border-2 border-ink/30 px-3 focus:border-primary"
                />
                {nameError && (
                  <p id="visite-erreur" className="mt-1 text-sm font-semibold text-red-700">
                    {nameError}
                  </p>
                )}
                <p className="mt-3 text-sm text-ink/70">
                  Votre prénom, le code et votre position dans le musée restent sur notre serveur le temps de la visite,
                  puis sont effacés dès que vous la quittez (une heure au plus après votre dernier pas). Aucune adresse IP
                  n’est enregistrée.
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button type="submit" disabled={step.kind === "busy"} data-track={`3D : ${step.mode === "create" ? "créer" : "rejoindre"} une visite à deux`} className={primary}>
                    {step.kind === "busy" ? "Un instant…" : step.mode === "create" ? "Créer la visite" : "Rejoindre"}
                  </button>
                  <button type="button" onClick={alone} data-track="3D : visiter seul" className={secondary}>
                    {step.mode === "create" ? "Annuler" : "Visiter seul"}
                  </button>
                </div>
              </form>
            )}

            {step.kind === "refused" && (
              <>
                <h2 id="visite-titre" className="font-display text-2xl font-extrabold">
                  Visite à deux
                </h2>
                <p className="mt-3 text-ink/80" role="alert">
                  {step.message}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {step.mode === "create" && (
                    <button type="button" onClick={() => setStep({ kind: "name", mode: "create" })} className={primary}>
                      Réessayer
                    </button>
                  )}
                  <button type="button" onClick={alone} data-track="3D : visiter seul" className={step.mode === "create" ? secondary : primary}>
                    Visiter seul
                  </button>
                </div>
              </>
            )}

            {step.kind === "active" && session && (
              <>
                <h2 id="visite-titre" className="font-display text-2xl font-extrabold">
                  Visite à deux · {session.code}
                </h2>
                <p className="mt-3 text-ink/80">
                  Envoyez ce lien à vos amis : en l’ouvrant, ils entrent dans la même visite (jusqu’à {MAX_VISITORS} visiteurs).
                  Votre personnage porte la couleur {mine?.name}.
                </p>
                <label htmlFor="visite-lien" className="mt-4 block font-semibold">
                  Lien de la visite
                </label>
                <div className="mt-1 flex flex-wrap gap-2">
                  <input
                    id="visite-lien"
                    readOnly
                    value={link}
                    onFocus={(event) => event.currentTarget.select()}
                    className="min-h-11 min-w-0 flex-1 rounded-xl border-2 border-ink/30 px-3 font-mono text-sm"
                  />
                  <button type="button" onClick={() => void copy(link)} data-track="3D : copier le lien de la visite à deux" className={primary}>
                    {copied ? "Copié !" : "Copier le lien"}
                  </button>
                </div>
                <p role="status" className="sr-only">
                  {copied ? "Lien copié." : ""}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button type="button" onClick={() => callbacks.current.onOpen(false)} className={primary}>
                    Continuer la visite
                  </button>
                  <button type="button" onClick={alone} data-track="3D : quitter la visite à deux" className={secondary}>
                    Quitter la visite à deux
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
