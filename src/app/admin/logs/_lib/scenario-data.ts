// The jury scenario's fictional "yesterday": one real crash hidden among noise.
// Each variant is plain data so anyone can read, tweak or add one.
// Times are "yesterday" in Paris time. As in the défi's story, the admin left at 15:45 yesterday,
// so every crash happens after that (DEPARTURE).

import type { LogLevel } from "@/db/schema";
import type { DiagnosisKey } from "@/lib/logger/diagnose";

export type SeedIncident = {
  component: string;
  message: string;
  level: LogLevel;
  /** Paris time of the first occurrence, yesterday. */
  at: [hours: number, minutes: number];
  /** Occurrences are spread over this many minutes. */
  spreadMinutes: number;
  occurrences: number;
  sessions: number;
  route: string;
  source: "server" | "client";
  cause: DiagnosisKey;
  /** What users did before the error (page paths and button labels). */
  path?: { type: "page" | "click"; label: string }[];
};

export type Option = { value: string; label: string };

/** When the admin left the office yesterday, in the défi's story (Paris time). */
export const DEPARTURE: [hours: number, minutes: number] = [15, 45];

export type Variant = {
  key: string;
  crash: SeedIncident;
  noise: SeedIncident[];
  questions: {
    time: Option[];
    component: Option[];
    action: Option[];
  };
  /** Value of the correct option for question 3. */
  correctAction: string;
};

const VISIT_PATH: SeedIncident["path"] = [
  { type: "page", label: "/" },
  { type: "click", label: "Commencer la visite" },
  { type: "page", label: "/salles/espace" },
  { type: "click", label: "Sauver ce souvenir" },
];

// Component names are the museum's real ones (docs/MUSEUM_SPEC.md §9).
export const VARIANTS: Variant[] = [
  {
    key: "souvenirs-vides",
    crash: {
      component: "Musée · Souvenirs",
      message: "Réponse vide de l’API : impossible d’afficher la question du souvenir",
      level: "error",
      at: [20, 13],
      spreadMinutes: 2,
      occurrences: 40,
      sessions: 26,
      route: "/salles/espace",
      source: "client",
      cause: "empty-response",
      path: VISIT_PATH,
    },
    noise: [
      { component: "API /expositions", message: "Temps de réponse > 3 s", level: "warning", at: [20, 11], spreadMinutes: 2, occurrences: 6, sessions: 6, route: "GET /api/expositions", source: "server", cause: "timeout" },
      { component: "Musée · Billet", message: "Image introuvable (404) : /images/billet-or.png", level: "error", at: [18, 42], spreadMinutes: 0, occurrences: 1, sessions: 1, route: "/billet", source: "client", cause: "missing-resource" },
      { component: "Musée · Plan", message: "Lien de salle invalide", level: "warning", at: [10, 5], spreadMinutes: 40, occurrences: 3, sessions: 3, route: "/salles", source: "client", cause: "validation" },
      { component: "Serveur", message: "Déploiement terminé", level: "info", at: [7, 30], spreadMinutes: 0, occurrences: 1, sessions: 0, route: "—", source: "server", cause: "unknown" },
    ],
    questions: {
      time: [
        { value: "18:42", label: "18:42" },
        { value: "20:13", label: "20:13" },
        { value: "07:30", label: "07:30" },
      ],
      component: [
        { value: "Musée · Souvenirs", label: "Musée · Souvenirs" },
        { value: "API /expositions", label: "API /expositions" },
        { value: "Musée · Billet", label: "Musée · Billet" },
      ],
      action: [
        { value: "restart", label: "Redémarrer le serveur" },
        { value: "database", label: "Vérifier la connexion à la base" },
        { value: "image", label: "Remplacer l’image manquante" },
      ],
    },
    correctAction: "database",
  },
  {
    key: "rotonde-bug",
    crash: {
      component: "Musée · Plan",
      message: "TypeError: Cannot read properties of undefined (reading 'slug')",
      level: "error",
      at: [21, 37],
      spreadMinutes: 6,
      occurrences: 23,
      sessions: 17,
      route: "/salles",
      source: "client",
      cause: "code-bug",
      path: [
        { type: "page", label: "/" },
        { type: "click", label: "Voir le plan du musée" },
        { type: "page", label: "/salles" },
        { type: "click", label: "Rotonde : salle suivante" },
      ],
    },
    noise: [
      { component: "API /expositions", message: "Salle renvoyée sans œuvres : format invalide", level: "warning", at: [21, 36], spreadMinutes: 6, occurrences: 4, sessions: 4, route: "GET /api/expositions", source: "server", cause: "validation" },
      { component: "Musée · Billet", message: "Image introuvable (404) : /images/partage.png", level: "error", at: [14, 20], spreadMinutes: 1, occurrences: 2, sessions: 2, route: "/billet", source: "client", cause: "missing-resource" },
      { component: "Musée · Salle", message: "Délai dépassé : l’affichage de la salle a pris plus de 3000 ms", level: "warning", at: [9, 12], spreadMinutes: 4, occurrences: 5, sessions: 5, route: "/salles/espace", source: "client", cause: "timeout" },
    ],
    questions: {
      time: [
        { value: "14:20", label: "14:20" },
        { value: "21:37", label: "21:37" },
        { value: "09:12", label: "09:12" },
      ],
      component: [
        { value: "Musée · Plan", label: "Musée · Plan" },
        { value: "Musée · Salle", label: "Musée · Salle" },
        { value: "Musée · Billet", label: "Musée · Billet" },
      ],
      action: [
        { value: "dev", label: "Transmettre à l’équipe dev (bug de code)" },
        { value: "database", label: "Vérifier la connexion à la base" },
        { value: "restart", label: "Redémarrer le serveur" },
      ],
    },
    correctAction: "dev",
  },
  {
    key: "expositions-lentes",
    crash: {
      component: "API /expositions",
      message: "Délai dépassé : la requête des œuvres a pris plus de 10000 ms",
      level: "error",
      at: [22, 48],
      spreadMinutes: 9,
      occurrences: 31,
      sessions: 22,
      route: "GET /api/expositions",
      source: "server",
      cause: "timeout",
      path: [
        { type: "page", label: "/" },
        { type: "click", label: "Commencer la visite" },
        { type: "page", label: "/salles/espace" },
        { type: "click", label: "Salle suivante : Salle Santé" },
      ],
    },
    noise: [
      { component: "Musée · Billet", message: "Image introuvable (404) : /images/podium.png", level: "error", at: [19, 58], spreadMinutes: 1, occurrences: 2, sessions: 2, route: "/billet", source: "client", cause: "missing-resource" },
      { component: "Musée · Souvenirs", message: "Réponse invalide : aucun choix sélectionné", level: "warning", at: [16, 31], spreadMinutes: 20, occurrences: 3, sessions: 3, route: "/salles/sante", source: "client", cause: "validation" },
      { component: "Musée · Salle", message: "Temps de réponse > 3 s", level: "warning", at: [22, 45], spreadMinutes: 3, occurrences: 4, sessions: 4, route: "/salles/planete", source: "client", cause: "timeout" },
    ],
    questions: {
      time: [
        { value: "16:31", label: "16:31" },
        { value: "19:58", label: "19:58" },
        { value: "22:48", label: "22:48" },
      ],
      component: [
        { value: "API /expositions", label: "API /expositions" },
        { value: "Musée · Souvenirs", label: "Musée · Souvenirs" },
        { value: "Musée · Billet", label: "Musée · Billet" },
      ],
      action: [
        { value: "load", label: "Alléger la requête et vérifier la charge du serveur" },
        { value: "image", label: "Remplacer l’image manquante" },
        { value: "cache", label: "Vider le cache du navigateur" },
      ],
    },
    correctAction: "load",
  },
];

export const findVariant = (key: string) => VARIANTS.find((v) => v.key === key);

/** Target time to diagnose: the coffee is cold after this. */
export const COFFEE_SECONDS = 5 * 60;
