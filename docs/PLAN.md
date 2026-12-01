# Plan — Nuit de l'Info 2026

> Summary of the team plan for Claude Code. The full illustrated version is
> `docs/NDI2026_Battle_Plan_Jury_Hub.docx`.

## Key facts

| | |
|---|---|
| The Night | Thursday 3 Dec 2026, 16:39 → Friday 4 Dec, 08:01 (Tunis = France time) |
| Goal | First place (ranking over prizes) |
| Line-up | National subject + **Un café, deux sucres, trois erreurs dans les logs** |
| Subject | 3 offered (2026 new, 2018, 2020). Ours: the 2026 museum, « Le Musée qui s'efface » — `docs/MUSEUM_SPEC.md` (draft until 16:39 Thursday) |
| Build | Claude Code, **Opus 5.5** for every session |
| Hosting | One domain `spiderverse-ndi.xyz` · Vercel (Next.js front + API routes) · Neon Postgres |
| Repo | https://github.com/ridha-gn/spiderverse-ndi-2026 (public, MIT) |
| Language | French for everything users and juries see |

## What wins the national subject

Every year a cause-driven sponsor asks for a **playful, educational web app for the general
public**, and the sponsor sets up the jury. They reward:
- fidelity to their message (use their resources, talk to their reps during the Night),
- one strong core interaction (quiz, scenario or simulation),
- accurate content with visible sources, positive tone,
- phone + desktop, accessible, fast, **online at 08:01** and for months afterwards,
- free licence and free assets, credited.

Past subjects: 2022 sexual health (Sida Info Service) · 2023 climate myths (Réseau Action
Climat) · 2024 ocean ↔ human body (Race for Water) · 2025 school digital independence (NIRD).

## Our challenge: the logs

- **Story:** a sysadmin finds a note — users reported a crash yesterday; no time, no
  screenshot, the colleague is on leave.
- **Build:** a system inside our national app that records errors, lets the admin find them
  later and helps explain their cause.
- **Win condition:** within minutes the admin knows what happened, which component, and has
  enough to fix it or hand it to the developers — « si le café est encore chaud, c'est gagné ».
- **Detailed spec:** `docs/LOGS_CHALLENGE_SPEC.md`.

Shortlist (only if the team adds one before the registration deadline): Pitch (SI4P),
Ctrl+Alt+Lab, Mascotte d'antan, Litha Coffee Loading.

## Hosting decisions

- Vercel + Neon: free, no sleeping server, database wakes in milliseconds, no time limit.
- Not Render free (sleeps after 15 min, free DB deleted after 30 days), not Supabase free
  (pauses after 7 days of low activity).
- Team domain `spiderverse-ndi.xyz` (bought on Porkbun): apex = app (`www.` redirects), `jury.` = hub.
- Safeguards: cap log storage, seed realistic sample errors after the Night, uptime monitor.

## The Night, hour by hour

| Time | Focus |
|---|---|
| 16:00 | Run the scaffold prompt (PROMPTS.md §1) |
| 16:39 – 17:30 | Read subject + sponsor resources, question reps, lock concept, register the logs challenge |
| 17:30 – 18:30 | Skeleton live on our domain, logging wired in from the start |
| 18:30 – 01:00 | National core only, until the main feature works end to end |
| 01:00 | Checkpoint — core works: start logs dashboard; otherwise everyone on the core |
| 01:00 – 05:00 | Logs dashboard, grouping, diagnosis view, timed jury scenario |
| 05:00 – 06:30 | Polish (French copy, mobile, accessibility, sources), Jury Hub, report, video |
| 07:00 – 07:45 | Final deploy and the challenge submission |
| 08:01 | Freeze |

## Deliverables

| Deliverable | Format | Ready by |
|---|---|---|
| National app | Live at `spiderverse-ndi.xyz` | 07:00 |
| Jury Hub | Single page at `jury.spiderverse-ndi.xyz` (spec: `docs/JURY_HUB_SPEC.md`) | 06:30 |
| Report | French, web page + PDF, 2–4 pages | 06:30 |
| Demo video | 60–90 s, French subtitles, YouTube unlisted | 06:15 |
| Presentation | 5–8 slides (embed + PDF) | 06:00 |
| README + LICENSE + CREDITS | In the repo | 07:00 |
