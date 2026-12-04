# Conforme by design

Challenge of the IUT de Bayonne et du Pays Basque: make the site of our national subject compliant with
French and EU law from its design — GDPR, trackers (loi Informatique et Libertés, art. 82), legal notice
(LCEN, art. 1-1) — with share buttons and an audience measurement that really works. Spec:
`docs/CONFORME_SPEC.md`.

No room in the museum: the challenge is the whole site. Its subdomain, https://conforme.spiderverse-ndi.xyz, opens
on the audience statistics.

## What a visitor sees

| Address | What |
|---|---|
| `/mentions-legales` | Publisher (the team), publication director, contact, host |
| `/confidentialite` | Privacy policy (GDPR art. 13), every item stored on the device, « Vos données sur cet appareil » (see and erase, refuse to be counted) |
| `/statistiques` | Our audience statistics, public: totals, last 14 days, top pages, latest page views (the jury's test visit appears within seconds) |
| Footer of every museum page | « Partager cette page » and the links above |

## How it works

- **One source of truth:** `_lib/legal.ts` lists the publisher, the host, the processors, each processing
  (the art. 30 register) and every cookie or storage key. The pages and the PDF are written from it.
- **Audience measurement** (`_lib/audience.ts`, `_lib/server/store.ts`, `src/app/api/audience/route.ts`,
  `_components/AudienceBeacon.tsx`): on each page, the browser posts the page's path. The server stores when,
  which site (from the Host header) and which page, in the table `audience_hits` (production) or in memory
  (development, previews, tests). No cookie, no identifier, no IP address or user agent stored; robots, the
  team's tools and unknown paths are not counted; same-origin only; 60 requests a minute per address.
  Not sent when the visitor refused on `/confidentialite`, or with Global Privacy Control / Do Not Track.
  Kept 13 months.
- **Share buttons** (`_components/ShareBar.tsx`): plain links to LinkedIn, Bluesky, Facebook, WhatsApp and
  e-mail, `rel="noopener noreferrer"`, plus the native share sheet and « Copier le lien ». Nothing from a
  network is loaded before a click.
- **Fixes elsewhere for compliance:** the error logger (`src/lib/logger/client.ts`) keeps its session id and
  breadcrumbs in memory instead of `sessionStorage`; the 3D narrator (`src/app/immersion/_lib/narrator.ts`)
  uses only on-device voices.

## Checking that the documents stay true

`_lib/conforme.test.ts` reads the source code and fails when a `localStorage` / `sessionStorage` key or a
cookie is not declared in `legal.ts`, when the logger stores anything on the device, or when a page loads a
third-party script, iframe, video or hosted font. Run `npm test`.

## The jury's test visit

1. The jury opens any page, for example `https://spiderverse-ndi.xyz/salles`.
2. Then `https://spiderverse-ndi.xyz/statistiques`: the visit is at the top of « Dernières pages vues ».

## TODO

- Full names of the team members whose GitHub profile shows none (`TEAM` in `_lib/legal.ts`).
