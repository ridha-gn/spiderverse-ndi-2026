// Server only. The pages of the Archives' internal portal, the website of the Web Security challenge. They
// are real routes (src/app/escape/…): a player can open them in the workstation's browser or in a real
// tab, read their source, fetch /escape/robots.txt with curl. They are made of fixed text and of values
// derived from the game's key; they read no file, touch no data of the museum, run no script, and their
// login only checks the game's own fake account.

import { CURATOR, DOMAIN, HOSTS } from "../game";
import type { Puzzle } from "./secrets";

const STYLE = `
  :root { color-scheme: light; }
  body { margin: 0; font: 15px/1.55 system-ui, sans-serif; background: #eef1f5; color: #14172b; }
  header { background: #14172b; color: #fff; padding: 18px 24px; }
  header h1 { margin: 0; font-size: 20px; }
  header p { margin: 4px 0 0; color: #9fe1cb; font-size: 13px; }
  main { max-width: 760px; margin: 24px auto; padding: 0 20px; }
  .card { background: #fff; border-radius: 12px; padding: 18px 22px; box-shadow: 0 1px 3px #0002; margin-bottom: 18px; }
  label { display: block; margin-top: 10px; font-weight: 600; }
  input { font: inherit; padding: 8px 10px; border: 1px solid #8a90a6; border-radius: 8px; width: 100%; max-width: 320px; }
  button { margin-top: 14px; font: inherit; font-weight: 700; padding: 9px 18px; border: 0; border-radius: 8px; background: #4f46e5; color: #fff; }
  .error { color: #b42318; font-weight: 700; }
  .warn { color: #b54708; font-weight: 700; }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #dde1ea; }
  footer { max-width: 760px; margin: 0 auto 32px; padding: 0 20px; color: #4b5068; font-size: 13px; }
`;

function page(title: string, body: string, comment = ""): string {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title}</title>${comment}
<style>${STYLE}</style>
</head>
<body>
<header>
<h1>Archives du Musée qui s’efface</h1>
<p>Portail interne · ${DOMAIN}</p>
</header>
<main>
${body}
</main>
<footer>Politique Zero Trust\u00a0: chaque accès est vérifié, aucun n’est acquis. · Jeu « Cyber Escape Challenge »\u00a0: site fictif.</footer>
</body>
</html>
`;
}

export function homePage(): string {
  return page(
    "Portail des Archives",
    `<div class="card">
<h2>Bienvenue sur le portail des Archives</h2>
<p>Inventaires, prêts entre musées et outils de conservation, pour le personnel du musée.</p>
<p>Ce portail est fermé au public. Les visiteurs retrouvent les collections sur le site du musée.</p>
</div>
<div class="card">
<h2>État des services</h2>
<table>
<tr><th>Service</th><th>Hôte</th><th>État</th></tr>
<tr><td>Serveur des souvenirs</td><td>${HOSTS.memoire.name}</td><td class="warn">Charge anormale</td></tr>
<tr><td>Sauvegardes</td><td>${HOSTS.backup.name}</td><td>En ligne</td></tr>
<tr><td>Passerelle Zero Trust</td><td>${HOSTS.firewall.name}</td><td>En ligne</td></tr>
</table>
</div>`,
    `
<!--
  TODO (équipe web, avant l'ouverture) : l'espace d'administration et la sauvegarde
  de la conservatrice ne doivent pas apparaître dans les moteurs de recherche.
  On les a « cachés » aux robots\u00a0: voir /escape/robots.txt
-->`,
  );
}

export const ROBOTS = `# robots.txt — ${DOMAIN}
# Merci aux robots d'indexation de ne pas visiter ces dossiers sensibles.
User-agent: *
Disallow: /escape/archives-admin/
Disallow: /escape/sauvegarde-conservateur/
`;

export function loginPage(error = "", user = ""): string {
  const safeUser = user.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 40);
  return page(
    "Connexion · Administration des Archives",
    `<div class="card">
<h2>Espace d’administration</h2>
<p>Réservé à la conservation. Toute connexion est journalisée.</p>
${error ? `<p class="error" role="alert">${error}</p>` : ""}
<form method="post" action="/escape/archives-admin/login">
<label for="identifiant">Identifiant</label>
<input id="identifiant" name="identifiant" autocomplete="username" value="${safeUser}">
<label for="motdepasse">Mot de passe</label>
<input id="motdepasse" name="motdepasse" type="password" autocomplete="current-password">
<button type="submit">Se connecter</button>
</form>
</div>`,
  );
}

export function adminPage(p: Puzzle): string {
  return page(
    "Tableau de bord · Administration des Archives",
    `<div class="card">
<h2>Tableau de bord</h2>
<p>Connectée\u00a0: <strong>${p.curatorLogin}</strong> (${CURATOR.name}, ${CURATOR.title}).</p>
<p class="warn">Connexion précédente\u00a0: 2046-12-03 01:58:40 depuis ${HOSTS.memoire.ip} (${HOSTS.memoire.name}) — ce n’était pas vous ?</p>
</div>
<div class="card">
<h2>Message épinglé</h2>
<p><em>${CURATOR.name}, 2046-12-02 à 23:47</em></p>
<p>Si quelque chose arrive cette nuit\u00a0: j’ai caché la clé USB de preuve dans le <strong>casier n° ${p.brick}</strong> des archives, sur le mur nord de la salle de sécurité. Analysez-la sur la station ${HOSTS.forensic.name}, jamais sur un poste relié au réseau.</p>
</div>
<div class="card">
<h2>Comptes</h2>
<table>
<tr><th>Compte</th><th>Rôle</th><th>Double authentification</th><th>Créé</th></tr>
<tr><td>${p.curatorLogin}</td><td>administration</td><td class="warn">désactivée</td><td>2039-04-11</td></tr>
<tr><td>archiviste</td><td>supervision</td><td>activée</td><td>2044-09-01</td></tr>
<tr><td>svc-effaceur</td><td>service</td><td class="warn">aucune</td><td class="warn">2046-12-03 01:52</td></tr>
</table>
</div>`,
  );
}

export type BackupFile = { name: string; date: string; size: number; type: string; body?: (p: Puzzle) => string; status?: 403 };

export const BACKUP: readonly BackupFile[] = [
  {
    name: "notes.txt",
    date: "03-Dec-2046 01:12",
    size: 642,
    type: "text/plain; charset=utf-8",
    body: (p) => `Notes perso — ${CURATOR.name} (${CURATOR.title})
NE PAS PARTAGER

- relancer l'équipe sécurité pour l'audit Zero Trust (encore repoussé...)
- vitrine 4\u00a0: changer l'éclairage avant la nocturne
- le portail m'oblige à changer de mot de passe tous les trois mois, j'en ai assez.
  Nouveau compte d'administration :
    identifiant  : ${p.curatorLogin}
    mot de passe\u00a0: ${p.curatorPassword}
  (je le garde ici, c'est plus simple\u00a0: ce dossier n'apparaît même pas dans les moteurs de recherche)
- si la nuit tourne mal\u00a0: voir le message épinglé dans le panneau d'administration
`,
  },
  {
    name: "planning-nuit.txt",
    date: "02-Dec-2046 18:40",
    size: 301,
    type: "text/plain; charset=utf-8",
    body: () => `Planning de la nuit du 2 au 3 décembre 2046

22:00  fermeture des salles
23:30  ronde (agent de sûreté)
01:00  sauvegarde nocturne vers le site externalisé (${HOSTS.backup.name})
02:00  supervision\u00a0: l'Archiviste de garde, salle de sécurité
`,
  },
  { name: "export-collections.csv", date: "01-Dec-2046 09:03", size: 184_320, type: "text/csv", status: 403 },
];

export function backupIndex(p: Puzzle): string {
  const size = (f: BackupFile) => (f.body ? Buffer.byteLength(f.body(p)) : f.size);
  const rows = BACKUP.map((f) => `<a href="/escape/sauvegarde-conservateur/${f.name}">${f.name}</a>${" ".repeat(Math.max(1, 30 - f.name.length))}${f.date}  ${String(size(f)).padStart(8)}`).join("\n");
  return `<!doctype html>
<html lang="fr">
<head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Index of /escape/sauvegarde-conservateur/</title></head>
<body>
<h1>Index of /escape/sauvegarde-conservateur/</h1><hr><pre>
<a href="/escape">../</a>
${rows}
</pre><hr>
</body>
</html>
`;
}

export function forbidden(): string {
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>403 Forbidden</title></head>
<body><h1>403 Forbidden</h1><p>Ce fichier est réservé à l’administration des Archives.</p><hr><pre>archives-httpd/2.4 (${DOMAIN})</pre></body></html>
`;
}
