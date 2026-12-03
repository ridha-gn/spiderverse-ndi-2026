"use client";

// The « Roue des Connaissances » on the casino's page: five sectors (colour, symbol, name), the pointer at the
// top, and the turn to the room of the card the server dealt. It never chooses anything itself.

import { useEffect, useRef, useState } from "react";
import { WHEEL, sectorOf, spinTarget, stopAngle } from "../_lib/games/wheel";
import { reducedMotion } from "./useCasino";
import { useSpin } from "./spin";

const SYMBOL: Record<(typeof WHEEL)[number]["symbol"], string> = {
  // Small drawings in a 24-unit box, centred on 0,0.
  orbite: "M-7 0a7 3 0 1 0 14 0a7 3 0 1 0 -14 0M-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0",
  croix: "M-2.5 -7h5v4.5h4.5v5h-4.5v4.5h-5v-4.5h-4.5v-5h4.5z",
  feuille: "M-6 6C-6 -2 0 -7 7 -7C7 1 2 6 -6 6M-6 6L2 -2",
  puce: "M-5 -5h10v10h-10zM-2 -8v3M2 -8v3M-2 5v3M2 5v3M-8 -2h3M-8 2h3M5 -2h3M5 2h3",
  foule: "M-6 6a3 3 0 0 1 6 0M0 6a3 3 0 0 1 6 0M-3 1.5a2 2 0 1 0 0.01 0M3 1.5a2 2 0 1 0 0.01 0M-3 -3a3 3 0 0 1 6 0",
};

const TAU = Math.PI * 2;
const SECTOR = TAU / WHEEL.length;

function sectorPath(i: number, r: number) {
  const a0 = i * SECTOR - Math.PI / 2;
  const a1 = (i + 1) * SECTOR - Math.PI / 2;
  return `M0 0L${r * Math.cos(a0)} ${r * Math.sin(a0)}A${r} ${r} 0 0 1 ${r * Math.cos(a1)} ${r * Math.sin(a1)}Z`;
}

/**
 * The wheel. While a spin is on (spin.ts), it turns at least four times and stops on `room`; otherwise it stands
 * on `room`, or at rest when no card is dealt.
 */
export function Wheel({ room }: { room: string | null }) {
  const { count, spinning } = useSpin();
  const index = room ? sectorOf(room) : -1;
  const [state, setState] = useState(() => ({ turn: index >= 0 && !spinning ? stopAngle(index) : 0, animate: false }));
  const handled = useRef<number | null>(null);

  useEffect(() => {
    if (!spinning || index < 0 || handled.current === count) return;
    // One frame at rest first, so that the turn is animated even when the wheel has just appeared.
    const frame = requestAnimationFrame(() => {
      handled.current = count;
      setState((s) => ({ turn: spinTarget(s.turn, index), animate: !reducedMotion() }));
    });
    return () => cancelAnimationFrame(frame);
  }, [spinning, count, index]);

  const turn = state.turn;
  const animate = state.animate;
  return (
    <figure className="mx-auto w-56 sm:w-64">
      <svg viewBox="-110 -118 220 228" role="img" aria-label={room && !spinning ? `La roue s’est arrêtée sur la salle ${WHEEL[sectorOf(room)]?.label ?? ""}` : "La Roue des Connaissances"}>
        <circle r="106" fill="#2a1f10" />
        <circle r="103" fill="none" stroke="#d9a93a" strokeWidth="4" />
        <g
          style={{
            transform: `rotate(${(turn * 180) / Math.PI}deg)`,
            transition: animate ? "transform 3.2s cubic-bezier(0.15, 0.85, 0.25, 1)" : "none",
          }}
        >
          {WHEEL.map((sector, i) => {
            const mid = (i + 0.5) * SECTOR - Math.PI / 2;
            const x = Math.cos(mid) * 62;
            const y = Math.sin(mid) * 62;
            const deg = ((i + 0.5) * 360) / WHEEL.length;
            return (
              <g key={sector.room}>
                <path d={sectorPath(i, 98)} fill={sector.colour} stroke="#14172b" strokeWidth="2" />
                <g transform={`translate(${x} ${y}) rotate(${deg})`}>
                  <path d={SYMBOL[sector.symbol]} transform="translate(0 -14) scale(1.2)" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  <text y="10" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">
                    {sector.label}
                  </text>
                </g>
              </g>
            );
          })}
          <circle r="16" fill="#d9a93a" stroke="#2a1f10" strokeWidth="3" />
        </g>
        {/* The pointer, at the top. */}
        <path d="M-9 -116L9 -116L0 -94Z" fill="#f5d27a" stroke="#2a1f10" strokeWidth="2" />
      </svg>
      <figcaption className="sr-only" aria-live="polite">
        {spinning ? "La roue tourne." : ""}
      </figcaption>
    </figure>
  );
}
