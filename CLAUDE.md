# CLAUDE.md — Nuit de l'Info 2026

> Read this file fully before every task. It is the contract for this repo.
> Reference docs: `docs/PLAN.md` · `docs/MUSEUM_SPEC.md` · `docs/LOGS_CHALLENGE_SPEC.md` ·
> `docs/JURY_HUB_SPEC.md` · `docs/CURL_CHALLENGE_SPEC.md` · `docs/CYBER_ESCAPE_SPEC.md` ·
> `docs/CASINO_CHALLENGE_SPEC.md` · `docs/CASSE_SITE_SPEC.md` · `docs/CONFORME_SPEC.md` ·
> `docs/mockups/` (interface mockups). Read the relevant spec before working on a module.
> Replace every «placeholder» right after the subject is revealed (16:39 Thursday).

## 1. What we are building

- **Event:** Nuit de l'Info 2026 — one night (16:39 → 08:01), judged afterwards for months.
- **National subject (draft, re-check Thursday 16:39):** 20th edition, three subjects offered. We take
  the new one: back from a trip to 2046, create a museum of humanity's successes from 2006 to 2046
  (inventions, discoveries, human adventures), open and accessible to everyone, to pass on and inspire.
- **Sponsor / audience:** no sponsor named on the subject sheet (Nuit de l'Info board) · general public,
  no prior knowledge assumed.
- **Our concept:** « Le Musée qui s'efface » — the visitor walks through rooms of real, sourced successes
  (2006–2026) and saves fading « souvenirs du futur » (2027–2046, clearly labelled as imagined) by
  answering questions about the real ones. Full spec: `docs/MUSEUM_SPEC.md`.
- **Goal:** first place. Juries are non-technical sponsor people for the national subject:
  message fidelity, engagement, polish and reliability beat technical complexity.

## 2. Challenges and module ownership

| Folder | Challenge | Human owner |
|---|---|---|
| `src/app/(app)/` + `src/content/` | National subject — the museum (`docs/MUSEUM_SPEC.md`) | «name» |
| `src/app/un-cafe-deux-sucres/` + `src/lib/logger/` + `src/app/admin/logs/` + `src/app/api/logs/` | Un café, deux sucres, trois erreurs dans les logs | «name» |
| `src/app/immersion/` | Immersive 3D visit of the museum (prototype, `docs/MUSEUM_SPEC.md` §13) | «name» |
| `src/app/terminal/` + `src/proxy.ts` | curl-moi ça — the museum as 80-column text for curl (`docs/CURL_CHALLENGE_SPEC.md`) | «name» |
| `src/app/cyber-escape/` + `src/app/api/cyber-escape/` + `src/app/escape/` + `src/app/(app)/salles/cyber-escape/` | Cyber Escape Challenge — a security escape game in the museum's backstage (`docs/CYBER_ESCAPE_SPEC.md`) | «name» |
| `src/app/(app)/table/` | All in sur l’expérience utilisateur — « Casino des Souvenirs — 2046 », the museum's casino (`docs/CASINO_CHALLENGE_SPEC.md`) | «name» |
| `src/app/(app)/mur/` | Casse-site — « Le Mur de l’Oubli », a brick-breaker in the museum (`docs/CASSE_SITE_SPEC.md`) | «name» |
| `src/app/conforme/` + `src/app/api/audience/` + `src/app/(app)/{mentions-legales,confidentialite,statistiques}/` | Conforme by design — the whole site made compliant with French and EU law (GDPR, trackers, legal notice), with our own cookie-free audience measurement (`docs/CONFORME_SPEC.md`) | «name» |
| `src/app/jury/` | Jury Hub (not a challenge) | «name» |

Only these seven are registered: the national subject, the logs challenge, « curl-moi ça », the
Cyber Escape Challenge (added on 2 December by the team lead; registration opens with the Night),
« All in sur l’expérience utilisateur » (CGI, added on 3 December by the team lead), « Casse-site »
(Capgemini, added on 3 December by the team lead) and « Conforme by design » (IUT de Bayonne et du Pays
Basque, added on 4 December by the team).
Do not build features for any other challenge unless a human adds it to this table.

**Stay inside your module's folder.** Touch shared files (`src/lib/`, `src/components/ui/`, layout, config) only when the task says so, and say which shared files you changed.

## 3. Stack — do not change without a human decision

- Model for all Claude Code sessions: Opus 5.5

- Next.js (App Router) + TypeScript (strict) + Tailwind CSS
- Back end = Next.js route handlers in `src/app/api/` (no separate server)
- Database = Neon Postgres via Drizzle ORM (`src/db/`); connection string in `DATABASE_URL`
- Hosting = Vercel project `spiderverse-ndi-2026` (Hobby); every merge to `main` deploys to production
- Repo: https://github.com/ridha-gn/spiderverse-ndi-2026 (public, MIT)
- Domain: `spiderverse-ndi.xyz` (app and national subject; `www.` redirects to it). **Every challenge has
  its own subdomain**, named after the challenge, all served by this app (`src/lib/subdomains.ts` + `src/proxy.ts`):
  `curl-moi-ca.` (curl-moi ça) · `un-cafe-deux-sucres.` (logs dashboard) · `cyber-escape.` (Cyber Escape) ·
  `all-in.` (casino) · `casse-site.` (Le Mur de l’Oubli) · `conforme.` (Conforme by design, its audience
  statistics) · `jury.` (Jury Hub).
  A new challenge = a new entry in `src/lib/subdomains.ts`, `vercel domains add`, and a CNAME at Porkbun (DNS is
  at Porkbun, not Vercel: a human adds the record). Its `pages` give the challenge's own pages short addresses
  on its subdomain (`cyber-escape.…/mission`).

Do not add a dependency unless it saves real work; say why when you add one.
Three.js (`three`) is allowed for the immersive visit only and must stay lazy-loaded from `src/app/immersion/`.
No paid APIs, no API keys in the client, no runtime LLM calls.

## 4. Non-negotiable rules

1. **All user-facing text is in French** (correct accents, « guillemets », espace avant ; : ! ?).
   Code, comments, commit messages stay in English.
2. **Content accuracy:** every factual claim shown to users comes from `src/content/sources.ts`
   with a source (title + URL). Never invent facts, figures or quotes. If unsure, write
   `TODO(source)` and tell the human. Imagined future exhibits (2027–2046) are always labelled
   « Souvenir du futur — imaginé » and never presented as fact (`docs/MUSEUM_SPEC.md` §3).
3. **Accessibility:** semantic HTML, labels on every control, visible focus, keyboard usable,
   alt text, contrast ≥ 4.5:1, respects `prefers-reduced-motion`.
4. **Mobile first:** must work at 360 px wide in portrait and on desktop.
5. **Light and fast:** no heavy libraries for small effects, optimise images, lazy-load below the fold.
6. **Free licence & free assets:** MIT for code; only assets we made or that are free to reuse,
   credited in `CREDITS.md`. No copyrighted characters, logos or music.
7. **Errors are never silent:** every caught error goes through `logger` (`src/lib/logger`).
8. **Never break `main`.** Run the checks below before saying a task is done.
9. **Privacy by design:** no third-party script, iframe, hosted font or analytics. Any new cookie, storage key,
   stored personal data or service must first be declared in `src/app/conforme/_lib/legal.ts` (the legal
   notice and privacy policy are written from it; `conforme.test.ts` fails otherwise).

## 5. Definition of done (run these, show the output)

```bash
npm run typecheck   # tsc --noEmit
npm run lint
npm test            # Vitest unit + robustness tests (no database needed)
npm run build
```

A task is done only when all four pass **and** you have listed:
- what you changed (files),
- how a human can see it in the browser (URL + clicks),
- anything left as TODO.

## 6. Working style

- **Plan first** for anything bigger than one file: give a short plan, wait for "go".
- **One challenge = its own branch and pull request.** Never mix two challenges in one branch.
  Label every commit with its challenge: `musee` (national subject), `logs`, `terminal` (curl-moi ça), `cyber` (Cyber Escape),
  `jury` (Jury Hub), `casino` (Casino des Souvenirs), `casse` (Le Mur de l’Oubli), `rgpd` (Conforme by design), `domains`/`docs` for shared files. Each challenge folder has a `README.md`.
- Small steps; commit after each working step (`feat(logs): group identical errors`).
- If the request is ambiguous, ask one question instead of guessing.
- Prefer simple, readable code over clever code — a human must explain it to a jury.
- Do not rewrite or reformat files you were not asked to touch.

## 7. Design tokens (shared by app, hub, slides)

- Colours: ink `#14172B`, primary `#4F46E5`, accent `#14B8A6`, warning `#F59E0B`, success `#12B76A`
- Font: Inter (fallback system-ui); radius 10–14 px; generous white space
- Tone of copy: positive, simple, reassuring, never guilt-tripping
