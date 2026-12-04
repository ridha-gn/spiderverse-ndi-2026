// The energy the coffee machine of the security room gives (room-life.ts): a bar, and the walking speed it
// allows. Shown on the game's page (SecurityRoom3D) and in the museum's copy of the room (Immersion).

import { useId } from "react";
import { speedFactor } from "@/app/cyber-escape/_lib/room-life";

const NB = " ";

export function EnergyMeter({ energy, className = "" }: { energy: number; className?: string }) {
  const id = useId();
  const value = Math.round(Math.max(0, Math.min(100, energy)));
  const pace = speedFactor(value).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return (
    <div className={`pointer-events-none w-44 rounded-lg bg-[#05080d]/85 px-3 py-2 text-left text-xs text-[#e6fffb] ${className}`}>
      <p className="flex justify-between font-bold">
        <span id={id}>Énergie</span>
        <span className="tabular-nums">{value > 0 ? `vitesse ×${NB}${pace}` : "à plat"}</span>
      </p>
      <div
        role="meter"
        aria-labelledby={id}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={`${value}${NB}%`}
        className="mt-1 h-2 overflow-hidden rounded-full bg-[#1c2a30]"
      >
        <div className="h-full rounded-full bg-[#e7c29a]" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
