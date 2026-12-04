// « Cyber Escape Challenge » as plain data, safe for the browser: the story, the three challenges and
// their equipment, the fake systems' names, the rules of the Oblivion Meter and of the score, and the
// shape of what the server tells the page (EscapeView). No answer, no hint and no secret is here: they
// are derived on the server only (_lib/server/), from a key the public repository does not hold.

const NB = " ";

export const CHALLENGE = "Cyber Escape Challenge";
export const MISSION = "L’Effaceur";
/** The room in the museum: its address, its door and its line on the map. */
export const ROOM_PATH = "/salles/cyber-escape";
export const ROOM_MAP_LINE = `3 défis · 1 souvenir`;
export const MUSEUM_URL = "https://spiderverse-ndi.xyz";
/** The Jury Hub's solution guide opens the mission with this query: it offers the judges' shortcut. */
export const JURY_QUERY = { name: "parcours", value: "jury" } as const;

/** The three challenges, in the order they open. Exactly three: Web Security, Digital Forensics, Network Security. */
export const CHALLENGE_IDS = ["web", "forensics", "network"] as const;
export type ChallengeId = (typeof CHALLENGE_IDS)[number];
export const isChallengeId = (value: unknown): value is ChallengeId => CHALLENGE_IDS.includes(value as ChallengeId);

/** What can be opened in the room: the three equipments, the archive lockers (the forensics' access step) and the exit door. */
export const EQUIPMENT_IDS = ["web", "wall", "forensics", "network", "door"] as const;
export type EquipmentId = (typeof EQUIPMENT_IDS)[number];
export const isEquipmentId = (value: unknown): value is EquipmentId => EQUIPMENT_IDS.includes(value as EquipmentId);

// ---- The fake systems: one naming plan for every screen, log and page ---------------------------
//
// Internal network 10.20.46.0/24 (2046). Outside addresses come from the ranges reserved for documentation
// (RFC 5737: 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), so they belong to nobody.

export const DOMAIN = "archives.musee.interne";
export const NIGHT = { date: "2046-12-03", start: "02:14:00", zone: "+01:00" } as const;
export const HOSTS = {
  soc: { name: "soc-01", ip: "10.20.46.10", role: "Poste de supervision" },
  forensic: { name: "forensic-01", ip: "—", role: "Station d’analyse isolée (hors réseau)" },
  firewall: { name: "fw-zt-01", ip: "10.20.46.1", role: "Passerelle Zero Trust" },
  switch: { name: "sw-core-01", ip: "10.20.46.2", role: "Commutateur de cœur" },
  memoire: { name: "srv-memoire-01", ip: "10.20.46.21", role: "Serveur des souvenirs" },
  backup: { name: "srv-backup-01", ip: "10.20.46.22", role: "Serveur de sauvegarde" },
  ups: { name: "ups-01", ip: "10.20.46.5", role: "Onduleur" },
} as const;
/** The museum's own public address, behind the firewall. */
export const PUBLIC_IP = "198.51.100.46";
export const CURATOR = { name: "Camille Verdier", title: "conservatrice en chef" } as const;
export const EVIDENCE_LABEL = "Evidence #0417";
export const INCIDENT_ID = "INC-20461203-0214";

// ---- The story --------------------------------------------------------------------------------

export const STORY = {
  pitch: `L’Effaceur, une IA hors de contrôle, efface un à un les souvenirs du musée. Vous êtes l’Archiviste, enfermé·e dans la salle de sécurité. Trouvez le code d’arrêt, entrez-le à la porte de sortie et sauvez le onzième souvenir.`,
  intro: [
    `02${NB}h${NB}14. Les alarmes hurlent. Sur le mur d’écrans, les œuvres de la rotonde pâlissent une à une.`,
    `L’Effaceur s’est glissé dans le réseau des Archives. La porte de la salle de sécurité s’est verrouillée derrière vous.`,
    `Trois équipements, trois défis. Chaque défi ouvre le suivant. La Jauge de l’Oubli baisse avec le temps et avec chaque erreur.`,
  ],
  fiction: `Tout est simulé : les machines, les adresses, L’Effaceur et la nuit de 2046 sont imaginés. Le jeu n’attaque rien et n’ajoute aucune faille au site.`,
} as const;

export type Challenge = {
  id: ChallengeId;
  /** As the challenge names it, then in French. */
  category: "Web Security" | "Digital Forensics" | "Network Security";
  field: string;
  /** The equipment it is played on. */
  equipment: string;
  host: string;
  title: string;
  /** What the player is told on opening the equipment. */
  brief: string;
  /** What it teaches, read once solved. */
  lesson: string;
};

export const CHALLENGES: readonly Challenge[] = [
  {
    id: "web",
    category: "Web Security",
    field: "Sécurité web",
    equipment: "Poste de supervision SOC-01",
    host: HOSTS.soc.name,
    title: "Le portail des Archives",
    brief: `Le portail d’administration des Archives tourne encore. L’Effaceur y est entré avec le compte de la conservatrice. Entrez à votre tour${NB}: un message d’urgence vous attend dans le panneau d’administration.`,
    lesson: `robots.txt n’est pas une protection${NB}: c’est une liste publique de ce que l’on voudrait cacher, et le premier fichier qu’un attaquant lit. Un identifiant ou un mot de passe ne s’écrit jamais dans un fichier accessible depuis le Web, ni dans un commentaire de page.`,
  },
  {
    id: "forensics",
    category: "Digital Forensics",
    field: "Investigation numérique",
    equipment: "Station d’analyse forensic-01",
    host: HOSTS.forensic.name,
    title: `La clé ${EVIDENCE_LABEL}`,
    brief: `La conservatrice a caché la clé USB laissée par L’Effaceur dans un casier des archives. Analysez-la sur la station isolée, sans jamais la modifier, et retrouvez la clé de session de L’Effaceur.`,
    lesson: `Une preuve s’analyse en lecture seule, sur une machine isolée, sans rien y écrire. Un fichier peut en transporter un autre (des données collées après la fin d’une image) et ses métadonnées parlent${NB}: on les vérifie avant de faire confiance à un fichier, et on les retire avant d’en publier un.`,
  },
  {
    id: "network",
    category: "Network Security",
    field: "Sécurité réseau",
    equipment: "Baie serveurs et pare-feu fw-zt-01",
    host: HOSTS.firewall.name,
    title: "Couper le canal de L’Effaceur",
    brief: `L’Effaceur parle encore à son serveur de commande. Repérez sa connexion parmi celles du musée, bloquez-la au pare-feu, puis lisez les journaux${NB}: le code d’arrêt d’urgence y apparaîtra.`,
    lesson: `Zero Trust${NB}: ne jamais faire confiance, toujours vérifier. On surveille ce qui sort du réseau, pas seulement ce qui entre, et l’on bloque une adresse à partir d’une preuve, pas d’une intuition${NB}: bloquer la mauvaise adresse coupe un service légitime.`,
  },
];

export const challengeOf = (id: ChallengeId): Challenge => CHALLENGES.find((c) => c.id === id)!;

/** The equipments of the room, as their labels read. */
export const EQUIPMENT: Record<EquipmentId, { name: string; short: string; verb: string; challenge: ChallengeId | null }> = {
  web: { name: "Poste de supervision SOC-01", short: "SOC-01", verb: "Allumer", challenge: "web" },
  wall: { name: "Les casiers des archives", short: "Casiers d’archives", verb: "Ouvrir un casier", challenge: null },
  forensics: { name: "Station d’analyse forensic-01", short: "Station d’analyse", verb: "Analyser", challenge: "forensics" },
  network: { name: "Baie serveurs et pare-feu", short: "Baie serveurs", verb: "Inspecter", challenge: "network" },
  door: { name: "Porte de sortie", short: "Sortie", verb: "Entrer le code", challenge: null },
};

// ---- The Oblivion Meter and the score -------------------------------------------------------

export const RULES = {
  /** Seconds from 100 % to 0 %, when the timer runs. */
  duration: 40 * 60,
  /** Points of the meter lost on each wrong answer (a wrong password, a legitimate address blocked, a wrong code). */
  wrongPenalty: 1,
  /** Hints per challenge, from the vaguest to the most direct. They are free. */
  hintsPerChallenge: 3,
  /** Score points for each challenge solved. */
  challengeBonus: 300,
  /** Below these, the room changes: texts blur, then glitches and the red alarm. */
  blurBelow: 50,
  glitchBelow: 20,
} as const;

export const HINTS_PER_CHALLENGE = RULES.hintsPerChallenge;

/** The 11th memory, saved when the exit door opens. Imagined, and always labelled so. */
export const ARCHIVE_MEMORY = {
  id: "archive-inviolable",
  year: 2043,
  title: "L’Archive inviolable",
  label: "Souvenir du futur — imaginé",
  text: `En 2043, les musées confient leurs souvenirs à une archive que personne ne peut effacer seul${NB}: chaque accès est vérifié, chaque copie est signée, et une équipe veille la nuit. On dit qu’elle est née d’une nuit de 2046 où une archiviste a refusé de laisser l’oubli gagner.`,
} as const;
export const BADGE = { title: "Archiviste certifié", line: "11 souvenirs sur 11" } as const;

// ---- What the server tells the page ---------------------------------------------------------

export type Stage = {
  web: boolean;
  /** The USB key is out of the wall (the forensics' access step, not a challenge). */
  gate: boolean;
  forensics: boolean;
  network: boolean;
  /** The exit door is open: the mission is won. */
  exit: boolean;
};

/** A value the player has found, shown in « Preuves trouvées ». Sent by the server only once earned. */
export type EvidenceId = "login" | "password" | "brick" | "usb" | "ip" | "sessionKey" | "code";
export type Evidence = { id: EvidenceId; label: string; value: string };

export type DockState = { plugged: boolean; mounted: "ro" | "rw" | null; extracted: boolean; unzipped: boolean };

export type EscapeView = {
  /** False until the player enters the room (POST start). */
  started: boolean;
  /** Seconds since the start, on the server's clock. */
  elapsed: number;
  noTimer: boolean;
  /** 0–100, now. */
  meter: number;
  /** Meter points lost per second (0 when the timer is off or the game is over). */
  drain: number;
  failed: boolean;
  stage: Stage;
  dock: DockState;
  /** The hint texts already asked for, per challenge. */
  hints: Record<ChallengeId, string[]>;
  wrong: number;
  /** Once the door is open. */
  result: { score: number; remaining: number; seconds: number } | null;
  /** Opened by the judges' shortcut: no score. */
  jury: boolean;
  /** What the player has found so far, in the order of the mission. */
  evidence: Evidence[];
};

export const EMPTY_VIEW: EscapeView = {
  started: false,
  elapsed: 0,
  noTimer: false,
  meter: 100,
  drain: 0,
  failed: false,
  stage: { web: false, gate: false, forensics: false, network: false, exit: false },
  dock: { plugged: false, mounted: null, extracted: false, unzipped: false },
  hints: { web: [], forensics: [], network: [] },
  wrong: 0,
  result: null,
  jury: false,
  evidence: [],
};

export type EquipmentState = "locked" | "open" | "solved";

/** Which equipment can be used now: each challenge opens the next; the wall opens with the web challenge. */
export function equipmentState(stage: Stage, id: EquipmentId): EquipmentState {
  switch (id) {
    case "web":
      return stage.web ? "solved" : "open";
    case "wall":
      return stage.gate ? "solved" : stage.web ? "open" : "locked";
    case "forensics":
      return stage.forensics ? "solved" : stage.web ? "open" : "locked";
    case "network":
      return stage.network ? "solved" : stage.forensics ? "open" : "locked";
    case "door":
      return stage.exit ? "solved" : stage.network ? "open" : "locked";
  }
}

/** The next thing to do, for the room's guide line and the text-only mode. */
export function nextStep(stage: Stage): EquipmentId {
  if (!stage.web) return "web";
  if (!stage.gate) return "wall";
  if (!stage.forensics) return "forensics";
  if (!stage.network) return "network";
  return "door";
}

/** The « Objectif » line: one plain sentence for the step in progress (the locker named once it is known). */
export function objective(stage: Stage, evidence: readonly Evidence[]): string {
  if (stage.exit) return "Mission accomplie\u00a0: le onzième souvenir est sauvé.";
  switch (nextStep(stage)) {
    case "web":
      return "Trouvez le mot de passe de la conservatrice sur le portail des Archives (poste SOC-01).";
    case "wall": {
      const brick = evidence.find((e) => e.id === "brick");
      return brick ? `Ouvrez le casier n°\u00a0${brick.value} des archives pour récupérer la clé USB.` : "Ouvrez le casier indiqué par le panneau d’administration.";
    }
    case "forensics":
      return "Analysez la clé USB dans le terminal de la station forensic-01.";
    case "network":
      return "Bloquez l’adresse de L’Effaceur au pare-feu fw-zt-01.";
    case "door":
      return "Tapez le code d’arrêt sur le clavier de la porte de sortie.";
  }
}

export const solvedCount = (stage: Stage) => CHALLENGE_IDS.filter((id) => stage[id]).length;

/** The room's clock: the night started at 02:14:00 and runs with the game. */
export function wallClock(elapsedSeconds: number): string {
  const total = 2 * 3600 + 14 * 60 + Math.max(0, Math.floor(elapsedSeconds));
  const h = Math.floor(total / 3600) % 24;
  const m = Math.floor(total / 60) % 60;
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

/** « 12 min 05 s », for the time left and the record. */
export function minutes(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}${NB}min${NB}${String(s % 60).padStart(2, "0")}${NB}s` : `${s}${NB}s`;
}
