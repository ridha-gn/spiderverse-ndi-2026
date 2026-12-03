# Spiderverse_ISITCom — Nuit de l’Info 2026

Application web de l’équipe **Spiderverse** pour la Nuit de l’Info 2026 (3–4 décembre 2026).

- **Application :** https://spiderverse-ndi.xyz
- **Espace jury :** https://spiderverse-ndi.xyz/jury
- **Code source :** https://github.com/ridha-gn/spiderverse-ndi-2026 — licence MIT

## Le projet

**Sujet national :** un musée des réussites de l’Humanité, de 2006 à 2046. Notre réponse : « Le Musée qui
s’efface » — des réussites bien réelles et sourcées, et des souvenirs du futur (imaginés) à sauver.

**Défi :** « Un café, deux sucres, trois erreurs dans les logs » — un système qui enregistre les erreurs
de l’application, les regroupe en incidents et aide l’administrateur à comprendre leur cause en moins de
cinq minutes.

## Technologies

- Next.js (App Router) + TypeScript + Tailwind CSS
- Base de données Neon Postgres via Drizzle ORM
- Hébergement Vercel (chaque fusion sur `main` est déployée)

## Lancer le projet en local

```bash
npm install
npx vercel env pull .env.local   # récupère DATABASE_URL et ADMIN_PASSWORD (accès Vercel requis)
npm run db:migrate               # crée les tables
npm run dev                      # http://localhost:3000
```

Vérifications avant chaque fusion :

```bash
npm run typecheck
npm run lint
npm test          # tests unitaires et de robustesse (sans base de données)
npm run build
```

Test de bout en bout contre un serveur lancé (local ou production)&nbsp;:

```bash
BASE_URL=https://spiderverse-ndi.xyz ADMIN_PASSWORD=… npm run test:smoke
```

## Pages utiles

| Page | Rôle |
|---|---|
| `/` | Le musée (sujet national) : entrée, salles, billet |
| `/admin/logs` | Tableau des incidents (identifiant `jury`) |
| `/admin/logs/scenario` | Scénario jury chronométré |
| `/jury` | Espace jury |
| `/api/health` | État du serveur et de la base |

## Équipe

«&nbsp;noms, rôles, école&nbsp;»

## Crédits

Voir [CREDITS.md](CREDITS.md). Kit de préparation de l’équipe : [docs/KIT_README.md](docs/KIT_README.md).
