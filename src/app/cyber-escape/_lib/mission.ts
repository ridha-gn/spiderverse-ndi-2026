// The Cyber Escape mission as plain data and plain functions: the six locks,
// their hints, what each one teaches, and the player's progress. No browser,
// no server and, above all, no answer: answers live on the server only
// (answers.ts), so nothing here can spoil a lock.

export const CHALLENGE = "Cyber Escape Challenge";
export const MISSION = "Alerte aux Archives";

export const LOCK_IDS = ["web", "crypto", "traces", "reseau", "reverse", "pwn"] as const;
export type LockId = (typeof LOCK_IDS)[number];

export type Lock = {
  id: LockId;
  /** The category as the challenge names it, and the same in French. */
  category: string;
  field: string;
  title: string;
  /** One sentence for the entry page: what the lock is, never how to open it. */
  brief: string;
  /** What the player is told when they reach the lock. */
  story: string;
  /** What the player reads when the lock opens: the real-world lesson, in two sentences. */
  lesson: string;
  /** From the vaguest to the most direct. */
  hints: readonly string[];
  /** Built and playable? */
  ready: boolean;
};

export const LOCKS: readonly Lock[] = [
  {
    id: "web",
    category: "Web Security",
    field: "Sécurité web",
    title: "Le portail oublié",
    brief: "Un vieux portail de maintenance traîne sur le réseau. Il demande un identifiant et un mot de passe que personne ne vous a donnés.",
    story:
      "L’intrus est passé par un portail de maintenance que tout le monde avait oublié. Entrez-y à votre tour. Il faut un identifiant et un mot de passe, et vous n’avez ni l’un ni l’autre : fouillez.",
    lesson:
      "Tout ce qu’un site envoie au navigateur peut être lu par n’importe qui : on n’y laisse jamais de secret, même en commentaire. Et robots.txt n’est pas un coffre : il indique aux curieux où regarder.",
    hints: [
      "Un navigateur peut montrer le code d’une page, pas seulement son apparence. Essayez le bouton « Code source ».",
      "Le commentaire parle des robots. Les sites rangent leurs consignes aux robots à une adresse connue : /robots.txt.",
      "Ouvrez l’adresse /sauvegarde/, puis le fichier de notes. L’identifiant est dans le code source de la première page.",
    ],
    ready: true,
  },
  {
    id: "crypto",
    category: "Cryptography",
    field: "Cryptographie",
    title: "Le message intercepté",
    brief: "L’intrus a laissé un message illisible. Les lettres sont là, mais pas à leur place.",
    story: "",
    lesson: "",
    hints: [],
    ready: false,
  },
  {
    id: "traces",
    category: "Digital Forensics",
    field: "Analyse de traces",
    title: "Le fichier suspect",
    brief: "Un fichier est apparu cette nuit dans les Archives. Ce qu’il montre compte moins que ce qu’il transporte.",
    story: "",
    lesson: "",
    hints: [],
    ready: false,
  },
  {
    id: "reseau",
    category: "Network Security",
    field: "Sécurité réseau",
    title: "La fuite",
    brief: "Des centaines d’échanges sur le réseau du musée, et un seul qui n’a rien à faire là.",
    story: "",
    lesson: "",
    hints: [],
    ready: false,
  },
  {
    id: "reverse",
    category: "Reverse Engineering",
    field: "Rétro-ingénierie",
    title: "Le vérificateur",
    brief: "Un petit programme brouillé décide si un mot de passe est le bon. Il suffit de le lire à l’envers.",
    story: "",
    lesson: "",
    hints: [],
    ready: false,
  },
  {
    id: "pwn",
    category: "Pwn",
    field: "Exploitation",
    title: "Le lecteur de badge",
    brief: "Le dernier verrou lit un nom de huit lettres. Personne n’a prévu ce qui arrive avec neuf.",
    story: "",
    lesson: "",
    hints: [],
    ready: false,
  },
];

/** Lock 1 is a pretend website. What the browser may know of it: its name, and the shape of a page. Its pages stay on the server (intranet.ts). */
export const PORTAL_HOST = "maintenance.musee.interne";
export type PortalPage = { path: string; title: string } & (
  | { status: 200; kind: "login"; source: string }
  | { status: 200; kind: "text"; body: string }
  | { status: 200; kind: "index"; entries: readonly { name: string; path: string; size: string }[] }
  | { status: 403 | 404; kind: "error"; body: string }
);

export const isLockId = (value: unknown): value is LockId => LOCK_IDS.includes(value as LockId);
export const lockOf = (id: LockId): Lock => LOCKS.find((lock) => lock.id === id)!;

/** What the browser remembers: the locks opened, and how many hints were asked for each. */
export type Progress = { solved: readonly LockId[]; hints: Readonly<Partial<Record<LockId, number>>> };
export const FRESH: Progress = { solved: [], hints: {} };

/** Reads what was stored, whatever it is: unknown locks, doubles and odd numbers are dropped. */
export function parseProgress(value: unknown): Progress {
  if (!value || typeof value !== "object") return FRESH;
  const raw = value as { solved?: unknown; hints?: unknown };
  const listed = Array.isArray(raw.solved) ? raw.solved : [];
  const solved = LOCK_IDS.filter((id) => listed.includes(id));
  const hints: Partial<Record<LockId, number>> = {};
  if (raw.hints && typeof raw.hints === "object") {
    for (const id of LOCK_IDS) {
      const count = (raw.hints as Record<string, unknown>)[id];
      if (typeof count === "number" && Number.isInteger(count) && count > 0) hints[id] = Math.min(count, lockOf(id).hints.length);
    }
  }
  return solved.length === 0 && Object.keys(hints).length === 0 ? FRESH : { solved, hints };
}

export function withSolved(progress: Progress, id: LockId): Progress {
  if (progress.solved.includes(id)) return progress;
  return { ...progress, solved: LOCK_IDS.filter((lock) => lock === id || progress.solved.includes(lock)) };
}

/** One more hint for this lock, up to the number it has. */
export function withHint(progress: Progress, id: LockId): Progress {
  const shown = progress.hints[id] ?? 0;
  if (shown >= lockOf(id).hints.length) return progress;
  return { ...progress, hints: { ...progress.hints, [id]: shown + 1 } };
}

/** The lock to open now: the first one still shut. Null when all six are open. */
export function currentLock(progress: Progress): Lock | null {
  return LOCKS.find((lock) => !progress.solved.includes(lock.id)) ?? null;
}

/** A lock can be looked at once every lock before it is open. */
export function reachable(progress: Progress, id: LockId): boolean {
  return LOCK_IDS.slice(0, LOCK_IDS.indexOf(id)).every((before) => progress.solved.includes(before));
}
