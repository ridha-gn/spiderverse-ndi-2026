// The security room « Cyber Escape Challenge » of the 3D visit, without three.js: its objects, what
// they are called, and which one is shut, next or open. The room (_three/cyber-room.ts) and the page
// (_components/CyberPanel.tsx) both read it; the page must not load three.js before the visit starts.

/** The room's name, on its door on the balcony and at the top of the screen (gallery-plan.ts). */
export const CYBER_ROOM = "Cyber Escape Challenge";

/** The locks, in the order of the mission (the same ids as src/app/cyber-escape/_lib/mission.ts). */
export const CYBER_LOCKS = ["web", "crypto", "traces", "reseau", "reverse", "pwn"] as const;
export type CyberLock = (typeof CYBER_LOCKS)[number];
/** The exit door, once the six locks are open: the incident report, then the end of the mission. */
export const CYBER_EXIT = "fin";

/** What each object is called when the visitor stands in front of it. */
export const CYBER_OBJECTS: Record<CyberLock, { name: string; verb: string }> = {
  web: { name: "Le poste de garde", verb: "Allumer" },
  crypto: { name: "Le tiroir du bureau", verb: "Ouvrir" },
  traces: { name: "La brique descellée", verb: "Retirer" },
  reseau: { name: "La baie des serveurs", verb: "Inspecter" },
  reverse: { name: "L’ordinateur portable", verb: "Lire" },
  pwn: { name: "Le lecteur de badge", verb: "Passer le badge" },
};

export type CyberState = "shut" | "next" | "open";

/** A lock is open once solved; the first one still shut is the next; the others wait. */
export function cyberStates(solved: readonly string[]): Record<CyberLock, CyberState> {
  const next = CYBER_LOCKS.find((lock) => !solved.includes(lock));
  return Object.fromEntries(CYBER_LOCKS.map((lock) => [lock, solved.includes(lock) ? "open" : lock === next ? "next" : "shut"])) as Record<
    CyberLock,
    CyberState
  >;
}
