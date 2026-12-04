// The health the snacks of the security room give (room-life.ts): a bar, and how far a slide goes with it.
// Shown in the museum's copy of the room (Immersion), under the coffee's energy.

import { useId } from "react";
import { slideReach } from "@/app/cyber-escape/_lib/room-life";

const NB = " ";

export function HealthMeter({ health, className = "" }: { health: number; className?: string }) {
  const id = useId();
  const value = Math.round(Math.max(0, Math.min(100, health)));
  const reach = slideReach(value).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return (
    <div className={`pointer-events-none w-44 rounded-lg bg-[#05080d]/85 px-3 py-2 text-left text-xs text-[#e6fffb] ${className}`}>
      <p className="flex justify-between font-bold">
        <span id={id}>Forme</span>
        <span className="tabular-nums">{value > 0 ? `glissade ×${NB}${reach}` : "glissade normale"}</span>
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
        <div className="h-full rounded-full bg-[#5ad19a]" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}
