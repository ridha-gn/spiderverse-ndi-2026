"use client";

import Link from "next/link";
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { IconName } from "@/content/museum";
import { ExhibitIcon } from "./ExhibitIcon";

export type RotundaRoom = {
  slug: string;
  name: string;
  icon: IconName;
  reel: number;
  futur: number;
};

/**
 * The museum's rotunda: one door per room, standing in a circle in 3D. The
 * visitor spins it by dragging, swiping, with the two buttons or the arrow
 * keys, and enters the door in front. Every door is a real link, so it also
 * works with the Tab key and a screen reader.
 */
export function Rotunda({ rooms }: { rooms: RotundaRoom[] }) {
  const [turns, setTurns] = useState(0); // how many doors we have turned past (can be negative)
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  // Each room stands twice around the ring, so neighbouring doors face the
  // visitor (36° apart for five rooms) and the ring turns endlessly.
  const slots = [...rooms, ...rooms];
  const count = slots.length;
  const step = 360 / count;
  const front = ((turns % count) + count) % count;

  const go = (delta: number) => setTurns((t) => t + delta);

  /** Turn the shortest way so that door `index` comes to the front. */
  function bringToFront(index: number) {
    setTurns((t) => {
      const current = ((t % count) + count) % count;
      let delta = index - current;
      if (delta > count / 2) delta -= count;
      if (delta < -count / 2) delta += count;
      return t + delta;
    });
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    drag.current = { x: event.clientX, moved: false };
  }
  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) > 40) {
      start.moved = true;
      go(dx < 0 ? 1 : -1);
    }
    // Keep the flag for the click that follows, then forget it.
    window.setTimeout(() => (drag.current = null), 0);
  }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") go(1);
    if (event.key === "ArrowLeft") go(-1);
  }

  const frontRoom = slots[front];
  const frontOpen = frontRoom.reel + frontRoom.futur > 0;

  return (
    <div data-component="Musée · Plan">
      <div
        className="rotunda-scene relative mx-auto h-[330px] w-full max-w-3xl select-none overflow-hidden sm:h-[380px]"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={onKeyDown}
      >
        <div className="rotunda-floor pointer-events-none absolute inset-x-0 bottom-[-150px] mx-auto size-[420px] rounded-full sm:size-[560px]" />
        <ul
          className="rotunda-ring absolute left-1/2 top-4 h-[270px] w-[176px] -translate-x-1/2 [--r:290px] sm:h-[310px] sm:w-[210px] sm:[--r:350px]"
          style={{ "--turn": -turns * step, "--step": step } as CSSProperties}
        >
          {slots.map((room, index) => {
            const copy = index >= rooms.length; // second copy: visible and clickable, but not announced twice
            const open = room.reel + room.futur > 0;
            const isFront = index === front;
            const door = (
              <>
                <ExhibitIcon name={room.icon} className={`mx-auto size-16 sm:size-20 ${open ? "text-primary-700" : "text-ink-muted"}`} />
                <span className="mt-3 block font-display text-xl font-extrabold leading-tight sm:text-2xl">{room.name}</span>
                <span className={`mt-2 block text-sm font-semibold ${open ? "text-primary-700" : "text-ink-muted"}`}>
                  {open ? `${room.reel} réussites · ${room.futur} souvenirs` : "Bientôt ouverte"}
                </span>
              </>
            );
            const shape = `flex h-full w-full flex-col justify-center rounded-t-[999px] rounded-b-2xl border-2 px-3 pb-5 pt-10 text-center ${
              open ? "border-ink bg-white" : "border-dashed border-line bg-surface"
            } ${isFront ? "shadow-[0_18px_40px_-18px_rgb(20_23_43/0.55)]" : ""}`;
            return (
              <li key={`${room.slug}-${index}`} aria-hidden={copy || undefined} className="rotunda-door" style={{ "--i": index } as CSSProperties}>
                {open ? (
                  <Link
                    href={`/salles/${room.slug}`}
                    draggable={false}
                    tabIndex={copy ? -1 : undefined}
                    data-track={`Entrer : ${room.name}`}
                    onFocus={() => bringToFront(index)}
                    onClick={(event) => {
                      if (drag.current?.moved) event.preventDefault(); // it was a swipe, not a click
                    }}
                    className={shape}
                  >
                    {door}
                  </Link>
                ) : (
                  <div className={shape}>{door}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => go(-1)}
          data-track="Rotonde : salle précédente"
          className="min-h-11 rounded-xl border-2 border-ink px-4 py-2 font-semibold hover:bg-surface"
        >
          <span aria-hidden="true">← </span>Salle précédente
        </button>
        <p role="status" className="min-w-40 text-center font-display text-lg font-extrabold">
          {frontRoom.name}
          <span className="sr-only">{frontOpen ? ", ouverte" : ", bientôt ouverte"}</span>
        </p>
        <button
          type="button"
          onClick={() => go(1)}
          data-track="Rotonde : salle suivante"
          className="min-h-11 rounded-xl border-2 border-ink px-4 py-2 font-semibold hover:bg-surface"
        >
          Salle suivante<span aria-hidden="true"> →</span>
        </button>
      </div>
      <p className="mt-2 text-center text-sm text-ink-muted">
        Faites tourner la rotonde en la faisant glisser, puis entrez par la porte située devant vous.
      </p>
    </div>
  );
}
