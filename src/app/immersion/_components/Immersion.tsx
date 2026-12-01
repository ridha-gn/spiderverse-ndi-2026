"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import type { Exhibit, Question } from "@/content/museum";
import { clientLogger } from "@/lib/logger/client";
import { ExhibitCard } from "../../(app)/_components/ExhibitCard";
import { SouvenirCard } from "../../(app)/_components/SouvenirCard";
import { useSavedSouvenirs } from "../../(app)/_lib/visit-store";
import type { MuseumApi, RoomInfo, Target } from "../_three/engine";

type Props = {
  rooms: RoomInfo[];
  room: { slug: string; name: string };
  exhibits: Exhibit[];
  questions: Question[];
  /** Ids of every souvenir of the museum, to show overall progress. */
  souvenirIds: string[];
};

type Phase = "intro" | "loading" | "running" | "error";

/**
 * The immersive visit: a first-person 3D museum (Three.js, loaded on demand)
 * with the museum's real content on top. Labels, quiz and progress are the
 * same components and the same saved state as the classic visit.
 */
export function Immersion({ rooms, room, exhibits, questions, souvenirIds }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const api = useRef<MuseumApi | null>(null);
  const noticeTimer = useRef<number | undefined>(undefined);
  const saved = useSavedSouvenirs();

  const [phase, setPhase] = useState<Phase>("intro");
  const [touch, setTouch] = useState(false);
  const [areaName, setAreaName] = useState("Rotonde");
  const [nearby, setNearby] = useState<Target | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [dark, setDark] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  function say(message: string) {
    setNotice(message);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 4500);
  }

  function onInteract(target: Target) {
    if (target.kind === "exhibit") setOpenId(target.id);
    else if (target.kind === "door") say(`${target.name} n’est pas encore ouverte en 3D. Elle vous attend dans la visite classique.`);
  }

  async function start() {
    if (!container.current) return;
    setPhase("loading");
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    const debug = new URLSearchParams(window.location.search).has("debug");
    setTouch(isTouch);
    try {
      const { createMuseum } = await import("../_three/engine");
      const museum = createMuseum(
        container.current,
        { rooms, room, exhibits: exhibits.map(({ id, kind, year, title, icon }) => ({ id, kind, year, title, icon })) },
        { onArea: setAreaName, onNearby: setNearby, onInteract, onLock: setLocked, onFade: setDark },
        { touch: isTouch, reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches, debug },
      );
      museum.setSaved(saved, false);
      api.current = museum;
      if (debug) (window as unknown as { __musee3d?: MuseumApi }).__musee3d = museum;
      setPhase("running");
      museum.requestLock();
    } catch (error) {
      clientLogger.exception("Musée · Immersion", error, { step: "démarrage de la scène 3D" });
      setPhase("error");
    }
  }

  function closePanel() {
    setOpenId(null);
    api.current?.setPaused(false);
    api.current?.requestLock();
  }

  // A souvenir saved in the panel comes back to life in the room.
  useEffect(() => {
    api.current?.setSaved(saved, true);
  }, [saved]);

  // While a panel is open the visitor stands still and gets the mouse back.
  useEffect(() => {
    api.current?.setPaused(openId !== null);
    if (openId === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenId(null);
        api.current?.setPaused(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openId]);

  useEffect(
    () => () => {
      window.clearTimeout(noticeTimer.current);
      api.current?.dispose();
      api.current = null;
    },
    [],
  );

  const open = openId ? exhibits.find((e) => e.id === openId) : undefined;
  const question = open ? questions.find((q) => q.restores === open.id) : undefined;
  const about = question ? exhibits.find((e) => e.id === question.about) : undefined;
  const savedCount = souvenirIds.filter((id) => saved.includes(id)).length;

  const prompt = !nearby
    ? null
    : nearby.kind === "exhibit"
      ? { verb: "Examiner", label: nearby.title }
      : nearby.kind === "exit"
        ? { verb: "Sortir", label: "Retour à la rotonde" }
        : nearby.open
          ? { verb: "Entrer", label: nearby.name }
          : { verb: "Fermée", label: `${nearby.name} · bientôt en 3D` };

  return (
    <div data-component="Musée · Immersion" className="fixed inset-0 overflow-hidden bg-[#06070d] text-white">
      <div ref={container} className="absolute inset-0" />

      {/* Fade used when walking through a doorway. */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-black transition-opacity duration-300 ${dark ? "opacity-100" : "opacity-0"}`}
      />

      <header className="absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-x-4 bg-gradient-to-b from-black/70 to-transparent px-3 pb-6 pt-2 sm:px-5">
        <Link href="/" className="flex min-h-11 items-center gap-2 font-display font-extrabold">
          <Logo size={28} />
          <span className="max-sm:sr-only">Le Musée qui s’efface</span>
        </Link>
        <nav aria-label="Autres façons de visiter" className="flex items-center gap-1 text-sm font-semibold">
          <Link href="/salles" className="flex min-h-11 items-center rounded-lg px-3 hover:bg-white/10">
            Visite classique
          </Link>
          <Link href="/billet" className="flex min-h-11 items-center rounded-lg px-3 hover:bg-white/10">
            Votre billet
          </Link>
        </nav>
      </header>

      {phase === "running" && (
        <>
          <p className="pointer-events-none absolute left-3 top-16 rounded-lg bg-black/55 px-3 py-1.5 text-sm sm:left-5">
            <span className="font-display font-extrabold">{areaName}</span>
            <span className="text-lavender">
              {" "}
              · {savedCount} souvenir{savedCount > 1 ? "s" : ""} sauvé{savedCount > 1 ? "s" : ""} sur {souvenirIds.length}
            </span>
          </p>

          {(locked || touch) && !open && (
            <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/90 ring-2 ring-black/40" />
          )}

          <div role="status" className="pointer-events-none absolute inset-x-0 bottom-28 flex flex-col items-center gap-2 px-4 text-center sm:bottom-10">
            {notice && <p className="rounded-xl bg-[#3a2e14] px-4 py-2 font-medium">{notice}</p>}
            {prompt && !open && (
              <p className="rounded-xl bg-black/70 px-4 py-2">
                {!touch && nearby?.kind !== "door" && <kbd className="mr-2 rounded bg-white/15 px-1.5 py-0.5 font-sans text-sm">E</kbd>}
                {!touch && nearby?.kind === "door" && nearby.open && <span className="mr-2 text-sm text-lavender">Avancez ou</span>}
                <strong className="font-semibold">{prompt.verb}</strong>
                <span className="text-lavender"> · {prompt.label}</span>
              </p>
            )}
            {!touch && !locked && !open && !prompt && (
              <p className="rounded-xl bg-black/60 px-4 py-2 text-sm text-lavender">
                Cliquez dans la scène pour regarder autour de vous · Échap pour libérer la souris
              </p>
            )}
          </div>

          {touch && !open && (
            <>
              <Joystick onMove={(x, y) => api.current?.setMove(x, y)} />
              {prompt && nearby && (nearby.kind !== "door" || nearby.open) && (
                <button
                  type="button"
                  onClick={() => api.current?.interact()}
                  data-track={`3D : ${prompt.verb}`}
                  className="absolute bottom-8 right-5 min-h-14 rounded-full bg-primary px-6 text-lg font-semibold shadow-lg"
                >
                  {prompt.verb}
                </button>
              )}
            </>
          )}
        </>
      )}

      {open && (
        <aside
          aria-label={open.title}
          className="absolute bottom-0 right-0 max-h-[78dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 text-ink shadow-2xl sm:top-0 sm:max-h-none sm:max-w-md sm:rounded-none sm:p-6"
        >
          <button
            type="button"
            autoFocus
            onClick={closePanel}
            data-track="3D : reprendre la visite"
            className="mb-4 min-h-11 rounded-xl border-2 border-ink px-4 font-semibold hover:bg-surface"
          >
            <span aria-hidden="true">← </span>Reprendre la visite
          </button>
          {open.kind === "futur" && question && about ? (
            <SouvenirCard
              exhibit={open}
              question={question}
              aboutTitle={about.title}
              reviewHint={`Indice : la réponse se trouve dans la vitrine « ${about.title} », dans cette salle.`}
            />
          ) : (
            <ExhibitCard exhibit={open} />
          )}
        </aside>
      )}

      {phase !== "running" && (
        <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-[#06070d]/92 px-4 py-20">
          <div className="w-full max-w-xl">
            {phase === "error" ? (
              <>
                <h1 className="font-display text-4xl font-extrabold">La visite immersive ne peut pas démarrer ici</h1>
                <p className="mt-3 text-lg text-lavender">
                  Cet appareil ou ce navigateur n’affiche pas la 3D. Tout le musée reste accessible en visite classique.
                </p>
              </>
            ) : (
              <>
                <h1 className="font-display text-4xl font-extrabold leading-tight sm:text-5xl">Entrez dans le musée</h1>
                <p className="mt-3 text-lg text-lavender">
                  Marchez dans la rotonde, passez la porte de la {room.name}, approchez-vous des vitrines et sauvez les
                  souvenirs du futur.
                </p>
                <dl className="mt-6 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold">Sur ordinateur</dt>
                    <dd className="text-lavender">
                      Cliquez pour regarder autour de vous. Marchez avec Z&nbsp;Q&nbsp;S&nbsp;D (ou W&nbsp;A&nbsp;S&nbsp;D) ou les flèches.
                      E pour examiner, Échap pour libérer la souris.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Sur téléphone</dt>
                    <dd className="text-lavender">
                      Manette en bas à gauche pour marcher. Glissez le doigt pour regarder. Touchez une vitrine ou une
                      porte.
                    </dd>
                  </div>
                </dl>
                <p className="mt-4 text-sm text-mist">
                  Prototype&nbsp;: la rotonde et la {room.name}. Les autres salles se visitent en visite classique.
                </p>
              </>
            )}
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
              {phase !== "error" && (
                <button
                  type="button"
                  onClick={start}
                  disabled={phase === "loading"}
                  data-track="Entrer dans le musée (3D)"
                  className="min-h-12 rounded-xl bg-primary px-6 text-lg font-semibold hover:bg-primary-700 disabled:opacity-70"
                >
                  {phase === "loading" ? "Ouverture des portes…" : "Entrer dans le musée"}
                </button>
              )}
              <Link href="/salles" className="inline-flex min-h-11 items-center font-semibold text-glow underline underline-offset-4">
                Préférer la visite classique
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Thumb stick for phones: reports the walking direction (x = sideways, y = forward). */
function Joystick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const knob = useRef<HTMLDivElement>(null);
  const origin = useRef<{ id: number; x: number; y: number } | null>(null);

  function set(x: number, y: number) {
    onMove(x, y);
    if (knob.current) knob.current.style.transform = `translate(${x * 34}px, ${-y * 34}px)`;
  }

  return (
    <div
      role="group"
      aria-label="Manette de déplacement"
      className="absolute bottom-6 left-5 flex size-28 touch-none items-center justify-center rounded-full border-2 border-white/40 bg-black/40"
      onPointerDown={(event) => {
        origin.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const start = origin.current;
        if (!start || start.id !== event.pointerId) return;
        const dx = (event.clientX - start.x) / 40;
        const dy = (event.clientY - start.y) / 40;
        const length = Math.max(1, Math.hypot(dx, dy));
        set(dx / length, -dy / length);
      }}
      onPointerUp={() => {
        origin.current = null;
        set(0, 0);
      }}
      onPointerCancel={() => {
        origin.current = null;
        set(0, 0);
      }}
    >
      <div ref={knob} className="size-12 rounded-full bg-white/85" />
    </div>
  );
}
