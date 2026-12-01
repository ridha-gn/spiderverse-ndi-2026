// Rule-based diagnosis: turns an error message into a probable cause and a
// suggested action, in French. Rules are checked in order; first match wins.
// Simple on purpose: a human must be able to explain each rule to a jury.

export type Diagnosis = {
  /** Stable key, also used by the jury scenario to check answers. */
  key: DiagnosisKey;
  cause: string;
  action: string;
};

export type DiagnosisKey =
  | "empty-response"
  | "timeout"
  | "missing-resource"
  | "validation"
  | "database"
  | "network"
  | "code-bug"
  | "unknown";

type Rule = Diagnosis & { test: RegExp };

const RULES: Rule[] = [
  {
    key: "empty-response",
    test: /réponse vide|reponse vide|empty response|no rows|aucune donnée|returned (null|empty)|résultat vide/i,
    cause: "La base de données a renvoyé une réponse vide : l’écran n’avait rien à afficher.",
    action: "Vérifier la connexion à la base et le contenu de la table concernée.",
  },
  {
    key: "timeout",
    test: /délai dépassé|timeout|timed out|etimedout|temps de réponse|too long/i,
    cause: "Un service a mis trop de temps à répondre (délai dépassé).",
    action: "Vérifier la charge et la disponibilité du service, puis alléger ou mettre en cache la requête.",
  },
  {
    key: "missing-resource",
    test: /\b404\b|introuvable|not found|ressource/i,
    cause: "Une ressource demandée (image, fichier ou page) est introuvable.",
    action: "Vérifier le chemin du fichier et le redéployer s’il manque.",
  },
  {
    key: "validation",
    test: /validation|invalide|invalid|format attendu|required field|champ obligatoire/i,
    cause: "Des données reçues ne respectent pas le format attendu.",
    action: "Vérifier le formulaire et la validation côté serveur.",
  },
  {
    key: "database",
    test: /relation .* does not exist|econnrefused|database_url|password authentication|connexion à la base|neon|postgres/i,
    cause: "La base de données est injoignable ou une requête vise une table qui n’existe pas.",
    action: "Vérifier la variable DATABASE_URL, l’état de Neon et les migrations.",
  },
  {
    key: "network",
    test: /failed to fetch|networkerror|load failed|network request failed|err_internet/i,
    cause: "Le navigateur n’a pas pu joindre le serveur (problème réseau).",
    action: "Vérifier la disponibilité de l’API et la connexion de l’utilisateur.",
  },
  {
    key: "code-bug",
    test: /cannot read propert|is not a function|is not defined|undefined|null|typeerror|referenceerror/i,
    cause: "Bug de code : une valeur inattendue (souvent vide) a été utilisée.",
    action: "Transmettre à l’équipe dev avec les étapes pour reproduire.",
  },
];

const FALLBACK: Diagnosis = {
  key: "unknown",
  cause: "Cause non identifiée automatiquement.",
  action: "Transmettre à l’équipe dev avec le résumé ci-dessous.",
};

export function diagnose(message: string, context?: Record<string, unknown> | null): Diagnosis {
  // A seeded or instrumented event may name its cause explicitly.
  const hint = typeof context?.cause === "string" ? context.cause : null;
  if (hint) {
    const byKey = RULES.find((r) => r.key === hint);
    if (byKey) return strip(byKey);
  }
  const rule = RULES.find((r) => r.test.test(message));
  return rule ? strip(rule) : FALLBACK;
}

function strip({ key, cause, action }: Rule): Diagnosis {
  return { key, cause, action };
}
