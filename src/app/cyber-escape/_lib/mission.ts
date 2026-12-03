// The Cyber Escape mission as plain data and plain functions: the six locks,
// their hints, what each one teaches, and the player's progress. No browser,
// no server and, above all, no answer: answers live on the server only
// (answers.ts), so nothing here can spoil a lock.

export const CHALLENGE = "Cyber Escape Challenge";
export const MISSION = "Alerte aux Archives";
/** The museum the game is set in (the national subject), where the ending sends the player back. */
export const MUSEUM_URL = "https://spiderverse-ndi.xyz";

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
    brief: "L’intrus a écrit à un complice. Chaque lettre de son message en cache une autre.",
    story:
      "Derrière le portail, une boîte d’envoi. L’intrus a écrit à un complice à 02\u00a0h\u00a006, avec une méthode de chiffrement très ancienne. Son message donne le mot de passe de la suite.",
    lesson:
      "Un chiffrement qui n’a que quelques clés possibles se casse en les essayant toutes\u00a0: le chiffre de César n’en a que 25. Pour protéger un vrai message, on utilise un algorithme reconnu avec une clé bien trop longue pour être essayée, jamais une méthode inventée soi-même.",
    hints: [
      "Chaque lettre a été remplacée par celle qui se trouve toujours le même nombre de places plus loin dans l’alphabet.",
      "C’est le chiffre de César\u00a0: il n’y a que 25 décalages possibles. Tournez la roue jusqu’à lire du français.",
      "Avec un décalage de 7, le message devient lisible. Le mot de passe est son dernier mot.",
    ],
    ready: true,
  },
  {
    id: "traces",
    category: "Digital Forensics",
    field: "Analyse de traces",
    title: "Le fichier suspect",
    brief: "Un fichier est apparu cette nuit dans les Archives. Ce qu’il montre compte moins que ce qu’il transporte.",
    story:
      "Une affiche est apparue cette nuit dans les Archives, une fausse exposition déposée par l’intrus. Il a effacé son nom des propriétés du fichier. Mais un fichier garde souvent plus de traces qu’on ne le croit\u00a0: trouvez le nom d’utilisateur de celui qui l’a créé.",
    lesson:
      "Une photo ou un document emporte des métadonnées\u00a0: appareil, date, parfois un lieu ou un nom d’utilisateur. Avant de publier un fichier, on les retire avec un outil fait pour ça, car vider un champ ne suffit pas toujours.",
    hints: [
      "L’image ne montre rien d’utile, et les propriétés ont été nettoyées. Regardez le fichier autrement.",
      "Ouvrez «\u00a0Octets bruts\u00a0» et lisez la colonne de droite, là où les octets deviennent du texte.",
      "Un chemin de fichier commence par C:\\Users\\ puis le nom du compte. Le nom d’utilisateur est le mot qui suit.",
    ],
    ready: true,
  },
  {
    id: "reseau",
    category: "Network Security",
    field: "Sécurité réseau",
    title: "La fuite",
    brief: "Des dizaines d’échanges sur le réseau du musée, et un seul qui n’a rien à faire là.",
    story:
      "Les souvenirs ne sont pas seulement effacés\u00a0: ils sont copiés ailleurs avant de disparaître. Voici le journal du réseau des Archives entre 02\u00a0h\u00a000 et 02\u00a0h\u00a015. Une machine du musée envoie les souvenirs à l’extérieur. Laquelle\u00a0?",
    lesson:
      "Une fuite se voit souvent dans les volumes\u00a0: une machine qui envoie beaucoup, la nuit, vers une adresse inconnue. Surveiller ce qui sort d’un réseau, et pas seulement ce qui y entre, permet de la repérer à temps.",
    hints: [
      "Une fuite, c’est un échange qui part du musée vers l’extérieur et qui transporte beaucoup.",
      "Gardez seulement ce qui sort du musée, puis triez par volume. Les grosses sauvegardes qui restent à l’intérieur ne sont pas une fuite.",
      "Une seule machine envoie des dizaines de mégaoctets vers «\u00a0inconnu\u00a0». Donnez son adresse, celle qui commence par 10.",
    ],
    ready: true,
  },
  {
    id: "reverse",
    category: "Reverse Engineering",
    field: "Rétro-ingénierie",
    title: "Le vérificateur",
    brief: "Un petit programme brouillé décide si un mot de passe est le bon. Il suffit de le lire à l’envers.",
    story:
      "Le poste de l’intrus est verrouillé par un petit programme qui vérifie son mot de passe. Il est brouillé, mais un programme ne peut pas cacher ce qu’il doit lui-même comparer. Lisez-le.",
    lesson:
      "Tout programme qui tourne chez quelqu’un peut être lu, même brouillé\u00a0: y cacher un mot de passe ne le protège pas. Un secret se vérifie sur un serveur, comme vos réponses dans ce jeu.",
    hints: [
      "Le mot de passe n’est pas écrit en clair, mais la liste «\u00a0cle\u00a0» contient tout ce qu’il faut pour le reconstruire.",
      "Pour la lettre n°\u00a0i, le programme prend la liste en partant de la fin et retire 3. Le résultat est le code d’une lettre\u00a0: ouvrez la table des codes.",
      "La première lettre vient du dernier nombre\u00a0: 100 − 3 = 97, c’est «\u00a0a\u00a0». Continuez avec 120, 117, 114…",
    ],
    ready: true,
  },
  {
    id: "pwn",
    category: "Pwn",
    field: "Exploitation",
    title: "Le lecteur de badge",
    brief: "Le dernier verrou lit un nom de huit lettres. Personne n’a prévu ce qui arrive avec neuf.",
    story:
      "Dernière porte\u00a0: la console de restauration ne s’ouvre qu’avec un badge d’administrateur, et vous n’en avez pas. Mais son lecteur a été écrit à la hâte. Regardez ce qu’il fait de sa mémoire quand vous tapez un nom.",
    lesson:
      "Un programme qui copie une saisie sans vérifier sa longueur peut écraser la mémoire voisine\u00a0: c’est un dépassement de tampon, l’une des plus anciennes failles. On vérifie toujours la taille de ce que l’on reçoit, et beaucoup de langages le font pour vous.",
    hints: [
      "Le lecteur a huit cases pour le nom. Regardez ce qui vient juste après.",
      "Rien n’empêche de taper neuf caractères\u00a0: le neuvième tombe dans la case du rôle.",
      "Tapez huit lettres puis A, par exemple ARCHIVES suivi de A.",
    ],
    ready: true,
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

/**
 * What the browser remembers: the locks opened, how many hints were asked for each, and, for the ending,
 * when the mission started, whether the incident report was filed and when (milliseconds since 1970).
 */
export type Progress = {
  solved: readonly LockId[];
  hints: Readonly<Partial<Record<LockId, number>>>;
  started?: number;
  /** Set when the incident report is right: the mission is over. */
  finished?: number;
  /** The six locks were opened by the judges' shortcut, not by playing: the ending gives no grade. */
  jury?: true;
};
export const FRESH: Progress = { solved: [], hints: {} };

const isTime = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value > 0;

/** Reads what was stored, whatever it is: unknown locks, doubles and odd numbers are dropped. */
export function parseProgress(value: unknown): Progress {
  if (!value || typeof value !== "object") return FRESH;
  const raw = value as { solved?: unknown; hints?: unknown; started?: unknown; finished?: unknown; jury?: unknown };
  const listed = Array.isArray(raw.solved) ? raw.solved : [];
  const solved = LOCK_IDS.filter((id) => listed.includes(id));
  const hints: Partial<Record<LockId, number>> = {};
  if (raw.hints && typeof raw.hints === "object") {
    for (const id of LOCK_IDS) {
      const count = (raw.hints as Record<string, unknown>)[id];
      if (typeof count === "number" && Number.isInteger(count) && count > 0) hints[id] = Math.min(count, lockOf(id).hints.length);
    }
  }
  const progress: Progress = { solved, hints };
  if (isTime(raw.started)) progress.started = raw.started;
  // A report can only have been filed once the six locks are open.
  if (isTime(raw.finished) && solved.length === LOCK_IDS.length) progress.finished = raw.finished;
  // The shortcut opens all six locks at once, so its mark means nothing on fewer.
  if (raw.jury === true && solved.length === LOCK_IDS.length) progress.jury = true;
  return solved.length === 0 && Object.keys(hints).length === 0 && progress.started === undefined ? FRESH : progress;
}

/**
 * The first time the mission is opened. Later visits keep the first time, and a mission begun before the
 * clock existed (locks already open, no start) stays without one rather than with a wrong one.
 */
export function withStart(progress: Progress, now: number): Progress {
  return progress.started === undefined && progress.solved.length === 0 ? { ...progress, started: now } : progress;
}

/** The incident report is right: the mission is over. Only once the six locks are open, and only once. */
export function withReport(progress: Progress, now: number): Progress {
  if (progress.finished !== undefined || currentLock(progress) !== null) return progress;
  return { ...progress, finished: now };
}

/**
 * The judges' shortcut (from the solution guide in the Jury Hub): the six locks open at once, in this
 * browser only, so a judge can look at every puzzle and reach the incident report in a minute. The
 * report still has to be answered, and the ending says it was the shortcut instead of giving a grade.
 */
export function juryShortcut(now: number): Progress {
  return { solved: [...LOCK_IDS], hints: {}, started: now, jury: true };
}

/** The query that offers the shortcut on the mission page: /mission?parcours=jury. */
export const JURY_QUERY = { name: "parcours", value: "jury" } as const;

export const hintsUsed =(progress: Progress): number => LOCK_IDS.reduce((sum, id) => sum + (progress.hints[id] ?? 0), 0);
export const HINTS_TOTAL = LOCKS.reduce((sum, lock) => sum + lock.hints.length, 0);

/** The analyst's grade at the end: fewer hints, more stars. Every grade is a success. */
export function grade(hints: number): { stars: 1 | 2 | 3; title: string } {
  if (hints <= 3) return { stars: 3, title: "Analyste d’élite" };
  if (hints <= 9) return { stars: 2, title: "Analyste de confiance" };
  return { stars: 1, title: "Analyste en devenir" };
}

/** How long the mission took, in French (« 23 min », « 1 h 05 »). Null when the start is unknown. */
export function duration(progress: Progress): string | null {
  if (progress.started === undefined || progress.finished === undefined || progress.finished < progress.started) return null;
  const minutes = Math.max(1, Math.round((progress.finished - progress.started) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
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
