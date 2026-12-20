# Project memory — Strength Portal

## Read first
`docs/HANDOFF.md` is the complete, up-to-date project backup / continuation brief
(the "whole story"). **Read it before doing anything** — it has the architecture,
variants, build/release process, versioning, security model, and full history.

## Standing owner preferences
- **Keep a complete backup updated.** After every response/working session,
  update `docs/HANDOFF.md` (its "Last updated" line, the chronological story, the
  current builds, and anything that changed) and give the owner the updated copy.
  The owner wants to be able to hand this to another LLM and continue without
  starting from scratch.
- Do all recommended and suitable actions without asking for clarification where
  reasonable; give a summary at the end.
- Develop in `index.html` (the **own** build is the unmodified file). Never
  hand-edit the big file per variant — use the `build/` scripts.
- Git: work on branch `claude/keen-carson-hj3y9j`, PR → squash-merge to main.
  GitHub via `gh api` (REST) only.
