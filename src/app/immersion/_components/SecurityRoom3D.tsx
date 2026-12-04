"use client";

// The Cyber Escape security room in 3D, for /salles/cyber-escape: the player walks in it and uses every
// object. three.js is loaded only here, on demand (src/app/immersion/_three/security-room.ts). Without WebGL
// the page falls back to the text-only room. An equipment opens the game's view (onOpen); the decoration
// shows its card (DecorCard). On a touch screen: a joystick to walk and an « Utiliser » button.

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { EQUIPMENT_IDS, equipmentState, type EquipmentId, type Stage } from "@/app/cyber-escape/_lib/game";
import { DecorCard } from "@/app/cyber-escape/_components/DecorCard";
import type { DecorId } from "@/app/cyber-escape/_lib/decor";
import { DECOR } from "@/app/cyber-escape/_lib/decor";
import { coffeeLine, coffeePrompt, newCoffee, speedFactor, type Coffee } from "@/app/cyber-escape/_lib/room-life";
import { clientLogger } from "@/lib/logger/client";
import { decorOf, lockLabel, type CyberLock } from "../_lib/cyber";
import type { SecurityRoom } from "../_three/security-room";

const NB = " ";

type Props = {
  meter: number;
  elapsed: number;
  stage: Stage;
  reduced: boolean;
  /** An equipment is open over the room: the scene stops drawing. */
  paused: boolean;
  onOpen: (id: EquipmentId) => void;
  onUnavailable: () => void;
};

export function SecurityRoom3D({ meter, elapsed, stage, reduced, paused, onOpen, onUnavailable }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const room = useRef<SecurityRoom | null>(null);
  const [decor, setDecor] = useState<DecorId | null>(null);
  const handlers = useRef({ onOpen, onUnavailable, setDecor });
  const [ready, setReady] = useState(false);
  const [aimed, setAimed] = useState<CyberLock | null>(null);
  const [touch, setTouch] = useState(false);
  const [coffee, setCoffee] = useState<Coffee>(newCoffee);
  const [coffeeSaid, setCoffeeSaid] = useState<string | null>(null);

  useEffect(() => {
    handlers.current = { onOpen, onUnavailable, setDecor };
  }, [onOpen, onUnavailable]);

  useEffect(() => {
    const query = window.matchMedia("(pointer: coarse)");
    const sync = () => setTouch(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | null = null;
    (async () => {
      try {
        const { createSecurityRoom } = await import("../_three/security-room");
        if (cancelled || !canvas.current) return;
        const created = createSecurityRoom(canvas.current, {
          reduced,
          onPick: (lock) => {
            const id = decorOf(lock);
            if (id) handlers.current.setDecor(id);
            else handlers.current.onOpen(lock as EquipmentId);
          },
          onAim: setAimed,
          onCoffee: (next, drank) => {
            setCoffee(next);
            // After a cup, a line; the first one also says what the post-it on the cups says (the corner's tip).
            if (drank) setCoffeeSaid(next.cups === 1 ? `${coffeeLine(1)} ${DECOR.coffee.text}` : coffeeLine(next.cups));
          },
        });
        room.current = created;
        observer = new ResizeObserver(() => created.resize());
        observer.observe(canvas.current);
        setReady(true);
      } catch (error) {
        clientLogger.exception("Cyber Escape · Salle 3D", error);
        if (!cancelled) handlers.current.onUnavailable();
      }
    })();
    return () => {
      cancelled = true;
      observer?.disconnect();
      room.current?.dispose();
      room.current = null;
    };
  }, [reduced]);

  useEffect(() => {
    const states = Object.fromEntries(EQUIPMENT_IDS.map((id) => [id, equipmentState(stage, id)])) as Record<EquipmentId, ReturnType<typeof equipmentState>>;
    room.current?.update({ meter, elapsed, stage, states });
  }, [meter, elapsed, stage, ready]);

  useEffect(() => room.current?.setPaused(paused || decor !== null), [paused, decor, ready]);

  // When an equipment's view closes, the keys go back to the room: walking on needs no click.
  const wasPaused = useRef(paused);
  useEffect(() => {
    if (wasPaused.current && !paused) canvas.current?.focus();
    wasPaused.current = paused;
  }, [paused]);

  useEffect(() => {
    if (!coffeeSaid) return;
    const timer = window.setTimeout(() => setCoffeeSaid(null), 7000);
    return () => window.clearTimeout(timer);
  }, [coffeeSaid]);

  const closeDecor = useCallback(() => {
    setDecor(null);
    canvas.current?.focus();
  }, []);

  const label = aimed === "decor-coffee" ? coffeePrompt(coffee) : aimed ? lockLabel(aimed) : null;
  const energy = Math.round(coffee.energy);
  const pace = speedFactor(coffee.energy).toLocaleString("fr-FR", { maximumFractionDigits: 1 });

  return (
    <div className="relative">
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label={`La salle de sécurité en 3D. Flèches ou ZQSD pour marcher, souris ou glisser pour regarder, E ou Entrée pour utiliser l’objet visé${NB}; les équipements s’ouvrent aussi avec les boutons sous la vue, ou les touches 1 à 5.`}
        className="block h-[62vh] min-h-[22rem] w-full bg-[#04070b] outline-none focus-visible:ring-2 focus-visible:ring-[#2dd4bf]"
      />
      {ready && <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#e6fffb]/80" />}
      {!ready && (
        <p role="status" className="absolute inset-0 flex items-center justify-center text-[#9cc4bc]">
          Mise sous tension de la salle…
        </p>
      )}
      {label && !decor && (
        <p
          aria-live="polite"
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#05080d]/85 px-3 py-1 text-sm font-bold text-[#e6fffb] ${touch ? "bottom-32" : "bottom-4"}`}
        >
          {touch ? "" : `E — `}
          {label.verb}
          {NB}: {label.name}
        </p>
      )}
      {ready && coffee.cups > 0 && (
        <div className="pointer-events-none absolute left-3 top-3 w-44 rounded-lg bg-[#05080d]/85 px-3 py-2 text-xs text-[#e6fffb]">
          <p className="flex justify-between font-bold">
            <span id="energie-label">Énergie</span>
            <span className="tabular-nums">{energy > 0 ? `vitesse ×${NB}${pace}` : "à plat"}</span>
          </p>
          <div
            role="meter"
            aria-labelledby="energie-label"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={energy}
            aria-valuetext={`${energy}${NB}%`}
            className="mt-1 h-2 overflow-hidden rounded-full bg-[#1c2a30]"
          >
            <div className="h-full rounded-full bg-[#e7c29a]" style={{ width: `${energy}%` }} />
          </div>
        </div>
      )}
      <p aria-live="polite" className={coffeeSaid ? "pointer-events-none absolute left-1/2 top-16 w-[min(32rem,90%)] -translate-x-1/2 rounded-lg bg-[#05080d]/90 px-4 py-2 text-sm text-[#e6fffb]" : "sr-only"}>
        {coffeeSaid ?? ""}
      </p>
      {ready && touch && !decor && (
        <>
          <Joystick onMove={(input) => room.current?.move(input)} />
          {aimed && (
            <button
              type="button"
              onClick={() => room.current?.use()}
              className="absolute bottom-6 right-4 rounded-full bg-[#2dd4bf] px-5 py-3 text-base font-bold text-[#04121a] shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5eead4]"
            >
              Utiliser
            </button>
          )}
        </>
      )}
      {decor && <DecorCard id={decor} onClose={closeDecor} />}
    </div>
  );
}

/** A thumb stick: drag the knob, the room walks; let go, it stops. */
function Joystick({ onMove }: { onMove: (input: { forward: number; strafe: number }) => void }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const RADIUS = 40;

  const follow = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = base.current?.getBoundingClientRect();
    if (!rect) return;
    let x = event.clientX - (rect.left + rect.width / 2);
    let y = event.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(x, y);
    if (length > RADIUS) {
      x = (x / length) * RADIUS;
      y = (y / length) * RADIUS;
    }
    setKnob({ x, y });
    onMove({ forward: -y / RADIUS, strafe: x / RADIUS });
  };
  const stop = () => {
    setKnob({ x: 0, y: 0 });
    onMove({ forward: 0, strafe: 0 });
  };

  return (
    <div
      ref={base}
      aria-hidden="true"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        follow(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) follow(event);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      className="absolute bottom-4 left-4 h-24 w-24 touch-none rounded-full border-2 border-[#2dd4bf]/60 bg-[#05080d]/60"
    >
      <span
        className="absolute left-1/2 top-1/2 h-10 w-10 rounded-full bg-[#2dd4bf]/85"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}
