# « Conforme by design »

Challenge proposed by the IUT de Bayonne et du Pays Basque (Département Informatique) for the Nuit de
l'Info 2026: make the site of the national subject publishable tomorrow without fearing the CNIL, from its
design. Theme: digital law — GDPR, trackers, legal notice.

## What is asked

On the site:
- a legal notice and a privacy policy that describe **this** site (a generic document costs −4; each
  statement the site contradicts costs −2);
- share buttons to at least two social networks, and an audience measurement that really works (free tool,
  home-made counter or server logs);
- no tracker needing consent before the visitor chooses, and refusing as easy as accepting.

In a PDF of 4 pages at most: the site's URL and read access to the statistics; the GDPR art. 30 register;
the choices for sharing and audience (exempt or under consent) with proof.

On the day, the jury visits a page we name, then checks it appears in our statistics (screenshots alone do
not count). An external statistics service would be a processor to declare.

Reference texts: GDPR art. 5, 6, 13, 25, 30; loi Informatique et Libertés art. 82; LCEN (legal notice, now
art. 1-1 since the SREN law of 21 May 2024); CNIL guidelines and recommendation on cookies; CNIL conditions
for exempt audience measurement.

## Our answer

« Le meilleur traceur est celui qu'on n'a pas besoin de faire accepter »: the site has **no tracker needing
consent**, so it shows no consent banner, and says why.

- **Audience:** a home-made counter. The browser posts the page's path; the server keeps when, which site,
  which page — no cookie, nothing written on the device, no IP or user agent stored, 13 months. The only
  thing read on the device is the visitor's own refusal, to respect it (keeping a choice is exempt under
  art. 82); counting itself needs no access to the terminal, and is anonymous once stored. Public page `/statistiques`.
  Opt-out still offered, and Global Privacy Control / Do Not Track respected.
- **Sharing:** plain links, no network script; native share sheet; copy link.
- **Documents written from the code:** `src/app/conforme/_lib/legal.ts`, checked by tests that read the source.
- **Fixes found by the audit:** the error logger no longer keeps an id in `sessionStorage`; the 3D narrator
  no longer uses online voices (which send the text to Google or Microsoft).

Code, addresses and the jury's test visit: `src/app/conforme/README.md`.
