// « Conforme by design » — what the site really does with data, in one place. The legal notice, the privacy
// policy, the « Vos données sur cet appareil » panel and the PDF's register are all written from this file,
// so they cannot say different things. When the code starts storing or sending something new, it goes here
// first (src/app/conforme/README.md says how to check).

export const SITE_URL = "https://spiderverse-ndi.xyz";
export const SITE_NAME = "Le Musée qui s’efface";
export const PRIVACY_EMAIL = "ridhagnounou.rg@gmail.com";
export const REPOSITORY = "https://github.com/ridha-gn/spiderverse-ndi-2026";
/** The date the documents were last brought in line with the code. */
export const UPDATED = "7 décembre 2026";

/** A member of the team that publishes the site. */
export type Member = { firstName: string; lastName: string; lead?: true };

/**
 * The team that publishes the site (the legal notice's « Éditeur »), with the real names the team lead gave
 * on 4 December 2026. Real names only: no GitHub account, no nickname. The lead is the publication director.
 */
export const TEAM: readonly Member[] = [
  { firstName: "Ridha", lastName: "Gnounou", lead: true },
  { firstName: "Ali", lastName: "Hlaoua" },
  { firstName: "Sarra", lastName: "Abbessi" },
  { firstName: "Wiem", lastName: "Cherni" },
  { firstName: "Mariem", lastName: "Nouira" },
  { firstName: "Rahma", lastName: "Babay" },
  { firstName: "Eya", lastName: "Abdellatif" },
  { firstName: "Hayfa", lastName: "Ben Lazreg" },
  { firstName: "Mohamed Olwen", lastName: "Charfi" },
  { firstName: "Samar", lastName: "Ben Abderrahmen" },
  { firstName: "Nour", lastName: "Amri" },
  { firstName: "Ikram", lastName: "Benali" },
  { firstName: "Nessrine", lastName: "Bensalem" },
  { firstName: "Fedi", lastName: "Osman" },
  { firstName: "Nour", lastName: "Harizi" },
  { firstName: "Khalil", lastName: "Hmissa" },
  { firstName: "Amine", lastName: "Zayeni" },
  { firstName: "Salsabil", lastName: "Selmi" },
];

/** « Prénom Nom », the order French readers expect. */
export const memberName = (m: Member) => `${m.firstName} ${m.lastName}`;
export const LEAD = TEAM.find((m) => m.lead)!;

/**
 * The host (LCEN art. 1-1, ex-art. 6-III, renumbered by the SREN law of 21 May 2024): the company that stores
 * and serves the site. Source: vercel.com/legal/privacy-policy. Vercel publishes no phone number; a
 * non-professional publisher only has to give the host's name and address (art. 1-1 II).
 */
export const HOST = {
  name: "Vercel Inc.",
  address: "440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis",
  contact: "privacy@vercel.com",
  url: "https://vercel.com",
} as const;

/** Processors (GDPR art. 28): who handles data for us, where. */
export const PROCESSORS = [
  {
    name: "Vercel Inc.",
    role: "Hébergement du site et exécution du serveur ; journaux techniques des requêtes (dont l’adresse IP), gérés par Vercel.",
    where: "États-Unis (fonctions serveur dans la région de Washington, iad1), avec un réseau de diffusion mondial",
    safeguard: "Certifié au Data Privacy Framework UE–États-Unis",
    url: "https://vercel.com/legal/privacy-policy",
  },
  {
    name: "Neon, LLC (groupe Databricks)",
    role: "Base de données du site : journal des erreurs, compteur de pages vues, badges visiteurs et visites à 4 de la visite en 3D.",
    where: "États-Unis (AWS us-east-1, Virginie du Nord)",
    safeguard: "Certifié au Data Privacy Framework UE–États-Unis (avec Databricks, Inc.), et clauses contractuelles types",
    url: "https://www.databricks.com/legal/privacynotice",
  },
] as const;

/** A legal basis, said simply. */
export type Basis = "interet-legitime" | "execution" | "aucune";

/** Each processing of personal data (the GDPR art. 30 register is written from this list). */
export const PROCESSINGS = [
  {
    id: "hebergement",
    name: "Fonctionnement et sécurité du site",
    purpose: "Afficher le site, le protéger contre les abus (limitation du nombre de requêtes) et diagnostiquer les pannes.",
    data: "Adresse IP, date et heure, page demandée, navigateur (en-tête User-Agent), dans les journaux techniques de l’hébergeur. Sur notre serveur, l’adresse IP sert seulement en mémoire à limiter les abus et n’est jamais enregistrée.",
    people: "Visiteurs du site",
    basis: "Intérêt légitime (art. 6.1.f RGPD) : faire fonctionner et sécuriser le site.",
    recipients: "L’équipe Spiderverse ; Vercel (hébergeur, sous-traitant).",
    transfer: "États-Unis (Vercel, Data Privacy Framework).",
    retention: "Mémoire du serveur : une minute. Journaux d’exécution chez l’hébergeur : une heure (offre Hobby de Vercel).",
    security: "HTTPS partout, en-têtes de sécurité, accès réservé à l’équipe.",
  },
  {
    id: "erreurs",
    name: "Journal des erreurs",
    purpose: "Repérer et corriger les erreurs du site (défi « Un café, deux sucres, trois erreurs dans les logs »).",
    data: "Message d’erreur, page, dernières actions sur la page (par exemple « clic : Valider »), navigateur (User-Agent), identifiant aléatoire de la page ouverte (non conservé sur l’appareil).",
    people: "Visiteurs qui rencontrent une erreur",
    basis: "Intérêt légitime (art. 6.1.f RGPD) : assurer le bon fonctionnement du site.",
    recipients: "L’équipe Spiderverse (tableau de bord protégé par mot de passe) ; Neon (base de données, sous-traitant) ; Vercel.",
    transfer: "États-Unis (Neon, Vercel).",
    retention: "30 jours au plus, et 10 000 erreurs au plus : les plus anciennes sont supprimées automatiquement.",
    security: "Tableau de bord derrière une connexion ; données limitées en taille et nettoyées à l’entrée.",
  },
  {
    id: "audience",
    name: "Mesure d’audience",
    purpose: "Savoir combien de pages sont vues, et lesquelles, pour améliorer le musée.",
    data: "Date et heure, site, page. Aucune adresse IP, aucun identifiant, aucun navigateur : ce ne sont pas des données personnelles une fois enregistrées.",
    people: "Visiteurs du site",
    basis: "Intérêt légitime (art. 6.1.f RGPD), pour la requête envoyée ; les statistiques enregistrées sont anonymes.",
    recipients: "Public (page Statistiques) ; Neon (base de données, sous-traitant) ; Vercel.",
    transfer: "États-Unis (Neon, Vercel).",
    retention: "13 mois, puis suppression automatique.",
    security: "Rien d’identifiant n’est enregistré ; requêtes acceptées seulement depuis nos propres pages, en nombre limité.",
  },
  {
    id: "badge-visiteur",
    name: "Badge visiteur de la visite en 3D",
    purpose: "Imprimer votre badge personnel à l’accueil et vous reconnaître quand vous revenez, sur cet appareil ou un autre.",
    data: "Le prénom ou le pseudonyme que vous choisissez, votre numéro de visiteur, votre niveau, les salles que vous avez visitées et votre carte MVP, la date de création de votre badge et celle de votre dernière visite.",
    people: "Visiteurs qui créent un badge à l’accueil de la visite en 3D",
    basis: "Exécution du service que vous demandez (art. 6.1.b RGPD) : un badge à votre nom. Vous pouvez le supprimer à tout moment dans les Réglages de la visite.",
    recipients: "L’équipe Spiderverse ; Neon (base de données, sous-traitant) ; Vercel.",
    transfer: "États-Unis (Neon, Vercel).",
    retention: "12 mois après votre dernière visite, puis suppression automatique ; immédiatement avec « Supprimer mon profil ».",
    security: "Numéro tiré au hasard, nombre d’essais limité, requêtes acceptées seulement depuis nos propres pages ; le numéro n’apparaît jamais dans une adresse ni dans les journaux.",
  },
  {
    id: "visite-a-deux",
    name: "Visite à 4 de la visite en 3D",
    purpose: "Vous permettre d’inviter des amis par un lien dans la visite en 3D, de vous voir marcher dans le musée, de vous écrire, de vous parler et de jouer ensemble au « Mur à deux ».",
    data: "Le code de la visite, le prénom ou le pseudonyme que vous choisissez (affiché au-dessus de votre personnage), votre place dans la visite (sa couleur), votre position dans le musée (la salle, l’endroit, la direction du regard, si vous marchez, courez, glissez ou tenez une lampe), l’empreinte (hachage SHA-256) du jeton secret de votre onglet, l’heure de votre arrivée et celle de votre dernier pas. Pendant une partie du « Mur à deux » seulement : la place de votre raquette, vos balles, les briques que vous touchez, ce que vous attrapez, vos pauses et le score qui en découle. Pour relier directement votre navigateur à ceux de vos amis : la description technique de la connexion, qui contient votre adresse IP, déposée quelques secondes sur notre serveur le temps que le lien s’établisse. Vos messages de la discussion : ils vont d’un navigateur à l’autre, et les cinq derniers passent aussi par notre serveur pour les visiteurs que le lien direct n’a pas pu joindre. Votre voix, seulement si vous ouvrez le micro : elle va directement de votre navigateur à ceux de vos amis, sans passer par notre serveur, et n’est enregistrée nulle part. Ni numéro de visiteur, ni rien de votre quête ou de votre badge.",
    people: "Visiteurs qui créent ou rejoignent une visite à 4",
    basis: "Exécution du service que vous demandez (art. 6.1.b RGPD) : une visite partagée avec les personnes à qui vous envoyez le lien.",
    recipients: "Les autres visiteurs de la même visite (jusqu’à quatre), qui voient votre prénom, votre position et, si vous jouez au « Mur à deux », votre partie, lisent vos messages, entendent votre voix si vous ouvrez le micro, et dont le navigateur connaît votre adresse IP (c’est le principe d’un lien direct) ; Cloudflare, dont le serveur de mise en relation (STUN) voit votre adresse IP pour établir ce lien ; l’équipe Spiderverse ; Neon (base de données, sous-traitant) ; Vercel.",
    transfer: "États-Unis (Neon, Vercel ; Cloudflare, société américaine au réseau mondial).",
    retention: "La partie du « Mur à deux », la description de la connexion et les messages sont remplacés à chaque mise à jour (plusieurs fois par seconde quand vous bougez, toutes les quelques secondes sinon) : la description disparaît dès que le lien est établi, un message vingt secondes après son envoi. Le reste est effacé dès que vous quittez la visite ou fermez l’onglet ; sinon une heure au plus après votre dernier pas (effacement automatique à la requête suivante du service). Une visite où personne ne bouge depuis un quart d’heure expire. Les messages affichés dans votre onglet disparaissent quand vous quittez la visite.",
    security: "Code tiré au hasard, nombre d’essais limité, requêtes acceptées seulement depuis nos propres pages ; seule l’empreinte du jeton est enregistrée, et le code ne passe jamais dans l’adresse d’une requête ni dans les journaux. Le lien direct est chiffré entre les navigateurs (DTLS et SRTP, les protections standard de WebRTC) ; le micro est fermé par défaut et le navigateur demande votre accord avant de l’ouvrir.",
  },
  {
    id: "equipe",
    name: "Connexion de l’équipe au tableau de bord des erreurs",
    purpose: "Réserver le tableau de bord à l’équipe.",
    data: "Un cookie de session signé, sans nom ni adresse électronique.",
    people: "Membres de l’équipe",
    basis: "Intérêt légitime (art. 6.1.f RGPD) : protéger le tableau de bord.",
    recipients: "L’équipe Spiderverse.",
    transfer: "Aucun (cookie sur l’appareil du membre).",
    retention: "8 heures.",
    security: "Cookie HttpOnly, Secure, signé.",
  },
] as const;

export type StorageItem = {
  /** The key or cookie name, exactly as in the code. */
  key: string;
  kind: "cookie" | "localStorage" | "sessionStorage";
  what: string;
  /** Why it needs no consent (loi Informatique et Libertés, art. 82). */
  why: string;
  duration: string;
  /** Where it is set. */
  where: string;
};

const NEEDED = "Strictement nécessaire au service que vous demandez (art. 82 de la loi Informatique et Libertés) : exempté de consentement.";
const CHOICE = "Garde un choix que vous avez fait (art. 82) : exempté de consentement.";

/** Everything the site stores on the visitor's device. Nothing else is stored, and nothing here is sent to anyone else. */
export const STORAGE: readonly StorageItem[] = [
  { key: "musee-souvenirs-v1", kind: "localStorage", what: "La liste des souvenirs que vous avez sauvés (leurs numéros seulement).", why: NEEDED, duration: "Jusqu’à ce que vous l’effaciez.", where: "Le musée" },
  { key: "musee-quete-v1", kind: "localStorage", what: "Votre avancée dans la quête des Archives oubliées.", why: NEEDED, duration: "Jusqu’à ce que vous l’effaciez.", where: "Le musée" },
  { key: "musee-casino-v2", kind: "localStorage", what: "Votre partie au Casino des Souvenirs (jetons scellés par le serveur, sans donnée personnelle).", why: NEEDED, duration: "Jusqu’à ce que vous l’effaciez.", where: "Casino des Souvenirs" },
  { key: "musee-mur-v1", kind: "localStorage", what: "Vos réglages, records et album du Mur de l’Oubli.", why: CHOICE, duration: "Jusqu’à ce que vous l’effaciez.", where: "Mur de l’Oubli" },
  { key: "musee-3d-reglages-v1", kind: "localStorage", what: "Vos réglages de la visite en 3D (voix, sensibilité…).", why: CHOICE, duration: "Jusqu’à ce que vous l’effaciez.", where: "Visite en 3D" },
  { key: "musee-3d-accueil-v1", kind: "localStorage", what: "Que vous avez déjà vu l’accueil de la visite en 3D (pour ne pas le répéter).", why: CHOICE, duration: "Jusqu’à ce que vous l’effaciez.", where: "Visite en 3D" },
  { key: "musee-visiteur-v1", kind: "localStorage", what: "Votre numéro de visiteur, pour vous reconnaître à l’accueil de la visite en 3D (votre prénom reste sur notre serveur).", why: NEEDED, duration: "Jusqu’à ce que vous l’effaciez ou supprimiez votre profil.", where: "Visite en 3D" },
  { key: "musee-progres-v1", kind: "localStorage", what: "Les salles que vous avez visitées en 3D, votre carte MVP et le numéro de visiteur à qui elles appartiennent, pour le niveau de votre badge.", why: NEEDED, duration: "Jusqu’à ce que vous l’effaciez ou supprimiez votre profil.", where: "Visite en 3D" },
  { key: "musee-visite-v1", kind: "sessionStorage", what: "Votre place dans une visite à 4 (son code, le jeton secret de votre onglet, votre place et le prénom choisi), pour la garder si la page est rechargée.", why: NEEDED, duration: "Jusqu’à la fermeture de l’onglet ou la fin de la visite à deux.", where: "Visite en 3D" },
  { key: "musee-3d-galerie-v1", kind: "sessionStorage", what: "Le balcon où reprendre la visite en 3D en revenant d’une page.", why: NEEDED, duration: "Jusqu’à la fermeture de l’onglet.", where: "Visite en 3D" },
  { key: "cyber-escape-ui-v2", kind: "localStorage", what: "Vos préférences du jeu Cyber Escape (son, mode texte, carnet).", why: CHOICE, duration: "Jusqu’à ce que vous l’effaciez.", where: "Cyber Escape" },
  { key: "cyber-escape-terminal-v2", kind: "sessionStorage", what: "L’écran du terminal du jeu Cyber Escape : ses lignes, les commandes tapées, le dossier courant, et si l’ouverture de session a déjà été montrée.", why: NEEDED, duration: "Jusqu’à la fermeture de l’onglet.", where: "Cyber Escape" },
  { key: "__Host-cyber-escape", kind: "cookie", what: "Votre partie de Cyber Escape (état signé par le serveur, sans donnée personnelle).", why: NEEDED, duration: "7 jours après la dernière action.", where: "Cyber Escape" },
  { key: "musee-audience-off", kind: "localStorage", what: "Votre refus d’être compté dans les statistiques, si vous l’avez demandé.", why: CHOICE, duration: "Jusqu’à ce que vous changiez d’avis.", where: "Cette page" },
];

/** Cookies used by the team only, never set for visitors. */
export const TEAM_COOKIES: readonly StorageItem[] = [
  { key: "ndi_admin", kind: "cookie", what: "Session de l’équipe sur le tableau de bord des erreurs.", why: NEEDED, duration: "8 heures.", where: "/admin/logs (équipe)" },
  { key: "ndi_scenario", kind: "cookie", what: "Exercice chronométré du jury sur le tableau de bord des erreurs.", why: NEEDED, duration: "24 heures.", where: "/admin/logs (équipe et jury)" },
];

/** Third-party services the visitor's browser contacts. */
export const THIRD_PARTIES = [
  "Aucun service tiers n’est chargé par nos pages : pas de police Google (nos polices sont servies par notre propre site), pas de vidéo intégrée, pas de bouton de réseau social intégré, pas d’outil de statistiques externe.",
  "Une seule exception, et seulement pendant une visite à 4 de la visite en 3D : pour relier directement votre navigateur à ceux de vos amis, il interroge un serveur de mise en relation (STUN) de Cloudflare, stun.cloudflare.com. Ce serveur voit votre adresse IP et vous la renvoie ; il ne reçoit ni votre prénom, ni vos messages, ni votre voix, et n’est jamais contacté hors d’une visite à 4.",
  "Les boutons de partage sont de simples liens : le réseau choisi n’est contacté qu’après votre clic, quand vous quittez notre site pour le sien.",
  "La voix de la visite en 3D est celle de votre appareil (synthèse vocale du navigateur, voix locales seulement) : le texte n’est envoyé à personne.",
] as const;
