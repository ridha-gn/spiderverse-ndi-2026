"use client";

// The Cyber Escape security room in 3D, for /salles/cyber-escape. three.js is loaded only here, on demand
// (src/app/immersion/_three/security-room.ts). Without WebGL the page falls back to the text-only room.

import { useEffect, useRef, useState } from "react";
import { EQUIPMENT, EQUIPMENT_IDS, equipmentState, type EquipmentId, type Stage } from "@/app/cyber-escape/_lib/game";
import { clientLogger } from "@/lib/logger/client";
import type { SecurityRoom } from "../_three/security-room";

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
  const handlers = useRef({ onOpen, onUnavailable });
  const [ready, setReady] = useState(false);
  const [hovered, setHovered] = useState<EquipmentId | null>(null);

  useEffect(() => {
    handlers.current = { onOpen, onUnavailable };
  }, [onOpen, onUnavailable]);

  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | null = null;
    (async () => {
      try {
        const { createSecurityRoom } = await import("../_three/security-room");
        if (cancelled || !canvas.current) return;
        const created = createSecurityRoom(canvas.current, {
          reduced,
          onPick: (id) => handlers.current.onOpen(id),
          onHover: setHovered,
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

  useEffect(() => room.current?.setPaused(paused), [paused, ready]);

  return (
    <div className="relative">
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label={"La salle de sécurité en 3D. Glisser ou flèches pour regarder autour\u00a0; les équipements s’ouvrent aussi avec les boutons sous la vue, ou les touches 1 à 5."}
        className="block h-[62vh] min-h-[22rem] w-full bg-[#04070b] outline-none focus-visible:ring-2 focus-visible:ring-[#2dd4bf]"
      />
      {!ready && (
        <p role="status" className="absolute inset-0 flex items-center justify-center text-[#9cc4bc]">
          Mise sous tension de la salle…
        </p>
      )}
      {hovered && (
        <p className="pointer-events-none absolute left-3 top-3 rounded-lg bg-[#05080d]/85 px-3 py-1 text-sm font-bold text-[#e6fffb]">
          {EQUIPMENT[hovered].name} · {EQUIPMENT[hovered].verb}
        </p>
      )}
    </div>
  );
}
