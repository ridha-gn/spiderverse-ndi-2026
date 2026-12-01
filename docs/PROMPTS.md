# Prompt pack — Nuit de l'Info 2026 (Claude Code · Opus 5.5)

How to use: copy a prompt, replace the «placeholders», paste it into the Claude Code
session that owns that module. One module = one session = one git worktree.

---

## 0. Golden rules (read once)

**Model:** Opus 5.5 for every session. Check with `/model` at the start of each session.

1. **Context beats cleverness.** Say what, why, for whom, and how we'll know it works.
2. **Always give acceptance criteria.** "Done when…" lines are what keep the model on target.
3. **Plan → approve → build.** For anything over one file, ask for a plan first.
4. **One task per prompt.** Small, verifiable steps beat one giant request.
5. **Make it verify itself.** End with "run typecheck, lint, build and show me the result".
6. **Fresh session per new task** (`/clear`) — long sessions drift and burn usage.
7. **Paste real material.** Paste the subject, the challenge text and the sponsor's resources
   word for word; never paraphrase them from memory.
8. **Humans check facts.** The model writes the code; a human verifies every claim and source.

---

## 1. Hour 0 — scaffold (before the subject, Thursday 16:00)

```
Read CLAUDE.md. Scaffold the project exactly as described there:
- Next.js App Router + TypeScript strict + Tailwind, Inter font, design tokens from §7.
- Folders from §2 with a placeholder page in each (French text "Bientôt disponible").
- Drizzle + Neon setup in src/db/ reading DATABASE_URL; one "health" table.
- GET /api/health returns { status: "ok", time } after a DB query.
- A minimal src/lib/logger with log(level, component, message, context) that writes
  to the console for now (the logs module will replace the storage later).
- npm scripts: typecheck, lint, build.
- MIT LICENSE, CREDITS.md, README.md (French) with placeholders.
Plan first, then build after my "go". Done when typecheck, lint and build pass.
```

## 2. 16:45 — turn the subject into a spec (use Claude chat or a fresh session)

```
Here is the national subject of the Nuit de l'Info 2026, word for word:
«paste the full subject»
Here are the sponsor's resources:
«paste links / text»

We are a team of «N» building with Claude Code in ~13 hours. Our only extra challenge is
"Un café, deux sucres, trois erreurs dans les logs" (error logging and diagnosis).
Propose 3 different concepts for a playful, educational web app for the general public.
For each: the core interaction in one sentence, what the user learns, why the sponsor's
jury would love it, where real errors could naturally happen (for the logs challenge),
and the main build risk.
Then recommend one and justify it against the subject's exact wording.
```

## 3. Core experience (national subject)

```
Read CLAUDE.md. Build the core experience in src/app/(app)/:
Concept: «one sentence»
User flow: «step 1 → step 2 → step 3 → result screen»
Content: use only src/content/sources.ts (create it with «N» items from the facts I paste
below; each item = claim, explanation, source title, source URL).
«paste facts + sources»
Requirements: French copy, mobile first, keyboard accessible, progress indicator,
encouraging feedback on wrong answers, final screen with a summary and a "rejouer" button.
Every caught error goes through logger with component "core".
Plan first. Done when I can play the whole flow on a 360 px screen and all checks pass.
```

## 4. Challenge — « Un café, deux sucres, trois erreurs dans les logs »

```
Read CLAUDE.md and docs/LOGS_CHALLENGE_SPEC.md (look at docs/mockups/fig6_logs.png and
fig8_scenario.png). Challenge text, word for word:
«paste the challenge page»

Build the logging system for our app:
1. Storage: Drizzle table `log_events` (id, timestamp, level, component, message,
   fingerprint, route, userAction, userAgent, context jsonb, requestId).
   Keep the last 10,000 rows or 30 days, whichever is smaller.
2. Capture: replace src/lib/logger so it writes to the DB (server) and POSTs to
   /api/logs (client). Add a React error boundary, window.onerror and
   unhandledrejection handlers, and API route error wrapping. Add a breadcrumb trail of
   the last 10 user actions attached to each error.
3. Grouping: fingerprint = hash(component + normalised message) so identical errors
   become one incident with a count, first seen and last seen.
4. Admin UI at /admin/logs (French), protected by a simple demo password from env:
   KPIs (errors 24 h, incidents, most affected component, current status), search
   (text, component, level, date range), incident list, incident detail showing
   when, which component, the user's path (breadcrumbs), probable cause and a
   suggested action, plus a "copier pour l'équipe dev" button with a Markdown summary.
5. Guided jury scenario at /admin/logs/scenario (French), matching the challenge story:
   « Un utilisateur a signalé un plantage hier. Pas d'heure, pas de capture, le collègue
   est en congé. » A « Lancer le scénario » button seeds a realistic incident history
   (one real crash among noise), starts a coffee-cup timer that cools down, and asks the
   juror 3 questions: when did it happen, which component, what to do. Stop the timer
   when all 3 are answered correctly and show « Le café est encore chaud ! » with the time.
6. A « Déclencher une erreur » button that causes a real, harmless error in the live app,
   so the juror sees it appear in the dashboard within seconds.
Done when: a juror can find yesterday's crash, its component and its cause in under
5 minutes with no explanation. Plan first, then build in small commits.
```

## 5. Jury Hub (05:00)

```
Read CLAUDE.md and docs/JURY_HUB_SPEC.md (mockups in docs/mockups/). Build the Jury Hub
at src/app/jury/ following this structure:
1 Hero (name, French tagline, sponsor problem in one sentence, buttons « Lancer
  l'application » and « Voir la démo (90 s) », live « En ligne » badge from /api/health)
2 Demo video (embed «YouTube URL», chapters) next to « Tester en 30 secondes »
  (steps: «step 1…4», each tagged with its feature or challenge)
3 One card for the logs challenge: what we built, links to /admin/logs and
  /admin/logs/scenario, and the demo password «password»
4 Report (read online + PDF «path»)
5 Behind the scenes: stack, MIT licence, repo «URL», sources, credits
6 Team: «names, roles, school»
Same design tokens as the app. French, mobile first, accessible, fast.
Done when every link works and Lighthouse accessibility ≥ 95.
```

## 6. Quality passes (05:00 – 06:30, one per fresh session)

**Fact check**
```
List every factual claim shown to users anywhere in the app. For each: file, text,
source in sources.ts or "MISSING". Do not change anything; output a table.
```

**Accessibility**
```
Audit the app and hub for accessibility (keyboard path, focus, labels, contrast,
alt text, headings order, reduced motion). List issues by severity, then fix the
critical and major ones only. Show what you changed.
```

**Mobile**
```
Check every page at 360 px and 768 px wide. Fix overflow, tap targets < 44 px,
text too small, overlapping elements. Show the list of fixes.
```

**French copy**
```
Review all user-facing French text: spelling, accents, typography (espaces avant ; : ! ?,
« guillemets »), consistent tutoiement/vouvoiement («choose one»), tone positive and
simple. Show a before/after table, then apply.
```

## 7. When something breaks

```
Bug: «what I did» → «what I expected» → «what happened» «paste error / logs».
Find the root cause before changing code: reproduce, read the relevant files, state
the cause in one sentence, then propose the smallest fix. Do not refactor anything
else. Verify with typecheck, lint, build and tell me how to confirm in the browser.
```

## 8. Final check (07:00)

```
Pre-submission check. Verify and report pass/fail for each:
production URL loads; /api/health ok; core flow end to end; /admin/logs login;
search and filters; incident grouping; guided scenario start to finish; « Déclencher une
erreur » shows up in the dashboard; log retention cap in place; Jury Hub links; no console errors;
LICENSE, README (French), CREDITS.md present; no secrets in the repo; no TODO(source)
left in user-facing text. Fix only blockers; list everything else.
```

## 9. Outside Claude Code (Claude chat)

**Report (2–4 pages)**
```
Write our French project report: Le problème · Notre solution · Choix de conception ·
Architecture (Next.js on Vercel + Neon) · Défi « logs » (what we built and how a juror
tests it) ·
Sources et crédits. Plain, precise, no marketing fluff. Material: «paste notes».
```
