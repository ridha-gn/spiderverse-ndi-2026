# NDI 2026 — Claude Code starter kit

Drop this folder's contents at the root of the team repo **before** running Claude Code.

```
CLAUDE.md                      ← read automatically by Claude Code every session
docs/PLAN.md                   ← the plan in short (for humans and Claude)
docs/LOGS_CHALLENGE_SPEC.md    ← our challenge, feature by feature
docs/JURY_HUB_SPEC.md          ← the jury page, section by section
docs/PROMPTS.md                ← copy-paste prompts for every stage of the Night
docs/mockups/*.png             ← interface mockups (placeholders until the subject is known)
docs/NDI2026_Battle_Plan_Jury_Hub.docx ← full illustrated plan for the team
```

## How to use it

1. Everyone: update Claude Code, run `/model`, select **Opus 5.5**.
2. Wednesday: test the pipeline — run PROMPTS.md §1 on a throwaway repo, deploy to Vercel.
3. Thursday 16:00: run PROMPTS.md §1 in the real repo.
4. 16:39: paste the subject into PROMPTS.md §2, choose the concept, then fill every «…» in
   CLAUDE.md and paste the official challenge text into docs/LOGS_CHALLENGE_SPEC.md.
5. Each owner works from their module's prompt, one Claude Code session per module.
