# Spec — « Un café, deux sucres, trois erreurs dans les logs »

Hub: Campus la Futaie (Lycée Saint-Joseph de Bressuire) · Theme: Exploitation.
Paste the official challenge text here on Thursday: «…»

## Goal

A juror plays a sysadmin who must understand yesterday's crash **in under 5 minutes**:
when, which component, what the user was doing, and what to do next.

## Six features (in build order)

1. **Capture** — `src/lib/logger`
   - Server: route-handler wrapper, DB errors, timeouts.
   - Client: React error boundary, `window.onerror`, `unhandledrejection`, POST to `/api/logs`.
   - Breadcrumbs: last 10 user actions (page views, clicks on buttons with `data-track`).
   - Fields: id, timestamp, level, component, message, fingerprint, route, userAction,
     breadcrumbs, userAgent, context (jsonb), requestId.
   - Retention: keep the last 10,000 rows or 30 days, whichever is smaller.
2. **Grouping** — fingerprint = hash(component + normalised message, numbers/ids stripped).
   Incident = fingerprint with count, first seen, last seen, affected sessions.
3. **Dashboard** — `/admin/logs` (French, demo login from env)
   - KPIs: errors (24 h), incidents, most affected component, current status.
   - Search: free text, component, level, date range; results grouped by incident.
4. **Diagnosis view** — `/admin/logs/[incidentId]`
   - Timeline of occurrences, component, user path (breadcrumbs), probable cause
     (rule-based: e.g. empty DB response, timeout, 404 asset, validation error),
     suggested action, raw context collapsed.
   - « Copier pour l'équipe dev »: Markdown summary (what, when, where, how often,
     steps to reproduce, probable cause, suggested fix, incident ID).
5. **Timed jury scenario** — `/admin/logs/scenario`
   - Intro: « Lundi, 8 h 02. Un message d'hier : des utilisateurs ont signalé un plantage.
     Pas d'heure, pas de capture, le collègue est en congé. »
   - « Lancer le scénario » seeds a realistic history (one real crash among noise) and starts
     a cooling coffee-cup timer.
   - Three questions answered using the dashboard: when? which component? what to do?
   - All correct → « Le café est encore chaud ! » + time. Reset button.
6. **Live error** — « Déclencher une erreur » causes a real, harmless error in the app; it
   appears in the dashboard within seconds.

## Entry page and address

The challenge has its own entry page, separate from the museum: `src/app/un-cafe-deux-sucres/`,
served at the root of https://un-cafe-deux-sucres.spiderverse-ndi.xyz. It gives the full title, the
dashboard and the timed scenario, the « Déclencher une erreur » button (public, rate-limited), and a
link to the museum it watches. Incidents are named by their component, never by a code like
`#04FFB8` (it looked like a colour).

## Done when

- A juror who has never seen the app finds the crash, its component and the action in
  under 5 minutes using only the scenario page and the dashboard.
- Works at 360 px wide, keyboard accessible, all French copy reviewed.
- Logging never crashes the app itself (logger failures are swallowed safely).
- typecheck, lint, build pass; demo login documented on the Jury Hub.

## Mockups

`docs/mockups/fig6_logs.png` (dashboard), `docs/mockups/fig8_scenario.png` (scenario),
`docs/mockups/fig3_challenges.png` (the logs section of the Jury Hub).
