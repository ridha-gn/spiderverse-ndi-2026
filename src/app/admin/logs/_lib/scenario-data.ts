// The jury scenario's fictional "yesterday": one real crash hidden among noise.
// Each variant is plain data so anyone can read, tweak or add one.
// Times are "yesterday" in Paris time. Component names are generic for now and
// can be renamed on Thursday to match the national app.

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

const QUIZ_PATH: SeedIncident["path"] = [
  { type: "page", label: "/" },
  { type: "click", label: "Commencer" },
  { type: "page", label: "/quiz" },
  { type: "click", label: "Question suivante" },
];

export const VARIANTS: Variant[] = [
  {
    key: "quiz-vide",
    crash: {
      component: "QuizEngine",
      message: "Réponse vide de l’API : impossible d’afficher la question",
      level: "error",
      at: [2, 13],
      spreadMinutes: 2,
      occurrences: 40,
      sessions: 26,
      route: "/quiz",
      source: "client",
      cause: "empty-response",
      path: QUIZ_PATH,
    },
    noise: [
      { component: "API /questions", message: "Temps de réponse > 3 s", level: "warning", at: [2, 11], spreadMinutes: 2, occurrences: 6, sessions: 6, route: "GET /api/questions", source: "server", cause: "timeout" },
      { component: "Page résultats", message: "Image introuvable (404) : /images/badge-or.png", level: "error", at: [18, 42], spreadMinutes: 0, occurrences: 1, sessions: 1, route: "/resultats", source: "client", cause: "missing-resource" },
      { component: "Formulaire contact", message: "Champ e-mail invalide", level: "warning", at: [10, 5], spreadMinutes: 40, occurrences: 3, sessions: 3, route: "/contact", source: "client", cause: "validation" },
      { component: "Serveur", message: "Déploiement terminé", level: "info", at: [7, 30], spreadMinutes: 0, occurrences: 1, sessions: 0, route: "—", source: "server", cause: "unknown" },
    ],
    questions: {
      time: [
        { value: "18:42", label: "18:42" },
        { value: "02:13", label: "02:13" },
        { value: "07:30", label: "07:30" },
      ],
      component: [
        { value: "QuizEngine", label: "QuizEngine" },
        { value: "API /questions", label: "API /questions" },
        { value: "Page résultats", label: "Page résultats" },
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
    key: "carte-null",
    crash: {
      component: "Carte interactive",
      message: "TypeError: Cannot read properties of undefined (reading 'lat')",
      level: "error",
      at: [21, 37],
      spreadMinutes: 6,
      occurrences: 23,
      sessions: 17,
      route: "/carte",
      source: "client",
      cause: "code-bug",
      path: [
        { type: "page", label: "/" },
        { type: "click", label: "Explorer la carte" },
        { type: "page", label: "/carte" },
        { type: "click", label: "Zoomer sur ma région" },
      ],
    },
    noise: [
      { component: "API /lieux", message: "Lieu renvoyé sans coordonnées", level: "warning", at: [21, 36], spreadMinutes: 6, occurrences: 4, sessions: 4, route: "GET /api/lieux", source: "server", cause: "validation" },
      { component: "Page résultats", message: "Image introuvable (404) : /images/partage.png", level: "error", at: [14, 20], spreadMinutes: 1, occurrences: 2, sessions: 2, route: "/resultats", source: "client", cause: "missing-resource" },
      { component: "API /scores", message: "Délai dépassé : la requête a pris plus de 3000 ms", level: "warning", at: [9, 12], spreadMinutes: 4, occurrences: 5, sessions: 5, route: "GET /api/scores", source: "server", cause: "timeout" },
    ],
    questions: {
      time: [
        { value: "14:20", label: "14:20" },
        { value: "21:37", label: "21:37" },
        { value: "09:12", label: "09:12" },
      ],
      component: [
        { value: "Carte interactive", label: "Carte interactive" },
        { value: "API /scores", label: "API /scores" },
        { value: "Page résultats", label: "Page résultats" },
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
    key: "scores-lents",
    crash: {
      component: "API /scores",
      message: "Délai dépassé : la requête des scores a pris plus de 10000 ms",
      level: "error",
      at: [0, 48],
      spreadMinutes: 9,
      occurrences: 31,
      sessions: 22,
      route: "GET /api/scores",
      source: "server",
      cause: "timeout",
      path: [
        { type: "page", label: "/" },
        { type: "click", label: "Commencer" },
        { type: "page", label: "/quiz" },
        { type: "click", label: "Voir mon score" },
      ],
    },
    noise: [
      { component: "Page résultats", message: "Image introuvable (404) : /images/podium.png", level: "error", at: [19, 58], spreadMinutes: 1, occurrences: 2, sessions: 2, route: "/resultats", source: "client", cause: "missing-resource" },
      { component: "Formulaire contact", message: "Champ e-mail invalide", level: "warning", at: [16, 31], spreadMinutes: 20, occurrences: 3, sessions: 3, route: "/contact", source: "client", cause: "validation" },
      { component: "API /questions", message: "Temps de réponse > 3 s", level: "warning", at: [0, 45], spreadMinutes: 3, occurrences: 4, sessions: 4, route: "GET /api/questions", source: "server", cause: "timeout" },
    ],
    questions: {
      time: [
        { value: "16:31", label: "16:31" },
        { value: "19:58", label: "19:58" },
        { value: "00:48", label: "00:48" },
      ],
      component: [
        { value: "API /scores", label: "API /scores" },
        { value: "Formulaire contact", label: "Formulaire contact" },
        { value: "Page résultats", label: "Page résultats" },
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
