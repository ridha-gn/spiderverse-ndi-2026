// Lock 1, « Le portail oublié »: a tiny pretend website, the maintenance portal
// the intruder came through. The player browses it inside the game.
//
// Server only: the game asks for one page at a time (/api/cyber-escape/intranet),
// so the pages are never in the code sent to the browser.
//
// It is a simulation: an address is only a key in the table below. No file is
// read, nothing is executed, and there is no real account behind the login.

import { PORTAL_HOST as HOST, type PortalPage as Page } from "./mission";

const LOGIN_SOURCE = `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <title>Portail de maintenance · Archives du musée</title>
    <!-- TODO (stagiaire) : retirer ce compte de test avant l'ouverture !
         identifiant : stagiaire
         mot de passe : rangé dans le dossier que les robots ne doivent pas voir -->
  </head>
  <body>
    <h1>Portail de maintenance</h1>
    <form method="post" action="/connexion">
      <label>Identifiant <input name="identifiant"></label>
      <label>Mot de passe <input name="motdepasse" type="password"></label>
      <button>Entrer</button>
    </form>
  </body>
</html>`;

const ROBOTS = `# Consignes pour les robots d'indexation
User-agent: *
Disallow: /sauvegarde/
Disallow: /journal/`;

const NOTES = `Notes pour moi (à supprimer avant vendredi !)

- arroser la plante de l'accueil
- compte de test du portail : mot de passe = noyau-2046
- demander pourquoi on « cache » ce dossier dans robots.txt
  alors que tout le monde peut l'ouvrir`;

const README = `Sauvegardes de l'équipe de maintenance.
Ce dossier ne devrait pas être visible depuis le réseau des visiteurs.`;

const PAGES: Record<string, Page> = {
  "/": { path: "/", title: "Portail de maintenance · Archives du musée", status: 200, kind: "login", source: LOGIN_SOURCE },
  "/robots.txt": { path: "/robots.txt", title: "robots.txt", status: 200, kind: "text", body: ROBOTS },
  "/sauvegarde/": {
    path: "/sauvegarde/",
    title: "Index de /sauvegarde/",
    status: 200,
    kind: "index",
    entries: [
      { name: "inventaire-2046.csv", path: "/sauvegarde/inventaire-2046.csv", size: "184 ko" },
      { name: "lisez-moi.txt", path: "/sauvegarde/lisez-moi.txt", size: "1 ko" },
      { name: "notes-stagiaire.txt", path: "/sauvegarde/notes-stagiaire.txt", size: "1 ko" },
    ],
  },
  "/sauvegarde/lisez-moi.txt": { path: "/sauvegarde/lisez-moi.txt", title: "lisez-moi.txt", status: 200, kind: "text", body: README },
  "/sauvegarde/notes-stagiaire.txt": { path: "/sauvegarde/notes-stagiaire.txt", title: "notes-stagiaire.txt", status: 200, kind: "text", body: NOTES },
  "/sauvegarde/inventaire-2046.csv": {
    path: "/sauvegarde/inventaire-2046.csv",
    title: "403 · Accès refusé",
    status: 403,
    kind: "error",
    body: "Ce fichier est réservé à l’administrateur des Archives.",
  },
  "/journal/": {
    path: "/journal/",
    title: "403 · Accès refusé",
    status: 403,
    kind: "error",
    body: "Le journal du réseau est réservé à l’administrateur des Archives.",
  },
};

/** What the player typed in the address bar, as a key of the table: « HTTP://maintenance.musee.interne/Sauvegarde?x » → « /sauvegarde/ ». */
export function cleanPath(typed: string): string {
  let path = typed.trim().toLowerCase().slice(0, 200);
  path = path.replace(/^[a-z]+:\/\//, "");
  if (path.startsWith(HOST)) path = path.slice(HOST.length);
  path = path.split(/[?#]/)[0].replace(/\/{2,}/g, "/");
  if (!path.startsWith("/")) path = `/${path}`;
  // A folder typed without its last slash is still the folder.
  if (Object.hasOwn(PAGES, `${path}/`)) path = `${path}/`;
  return path;
}

/** The page at this address of the pretend site: always an answer, a « 404 » page when there is nothing. */
export function visit(typed: string): Page {
  const path = cleanPath(typed);
  if (Object.hasOwn(PAGES, path)) return PAGES[path];
  return { path, title: "404 · Page introuvable", status: 404, kind: "error", body: "Il n’y a rien à cette adresse du portail." };
}
