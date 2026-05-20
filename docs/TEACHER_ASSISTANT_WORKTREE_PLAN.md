# Teacher Assistant Context And Worktree Plan

This repo is the DeerFlow-based development base for the teacher private assistant.

## Current Strategy

Use `deer-flow-src/main` as the primary development line.

The extra worktrees are now reserved for isolated experiments, risky refactors, or parallel trial work. They are not the default development path. This keeps Git history and integration simple while still preserving a way to split work when context or risk grows.

For normal iterations:

1. Work in `deer-flow-src` on `main`.
2. Keep each iteration small enough to review.
3. Commit after a verified unit of progress.
4. Record decisions and next steps in the project context docs.

Use a separate worktree only when one of these is true:

- a change may destabilize the currently runnable app
- two approaches need to be compared
- a separate Codex window needs a clean bounded workspace
- the task has a clear ownership boundary and should not mix with the main working tree yet

## Baseline

The `main` branch is the local baseline that preserves the currently working DeerFlow setup:

- local development runs through `make dev`
- the app is served at `http://localhost:2026`
- DashScope OpenAI-compatible access is configured locally through `.env`
- the local model config uses `qwen3.5-plus`
- first-pass Chinese auth and metadata text is in place

Local runtime files are intentionally not tracked:

- `.env`
- `frontend/.env`
- `config.yaml`
- `logs/`
- `backend/.deer-flow/`
- `backend/.venv/`
- `frontend/node_modules/`
- `frontend/.next/`

When a new worktree needs to run independently, copy the local-only config files from the main worktree:

```bash
cp ../deer-flow-src/.env ./.env
cp ../deer-flow-src/config.yaml ./config.yaml
cp ../deer-flow-src/frontend/.env ./frontend/.env
```

Do not commit those files.

## Context Documents

New Codex windows should first read these docs instead of relying on a long chat transcript:

- `docs/TEACHER_ASSISTANT_ROADMAP.md`
- `docs/TEACHER_ASSISTANT_DECISIONS.md`
- `docs/TEACHER_ASSISTANT_DEVLOG.md`
- `docs/TEACHER_ASSISTANT_WORKTREE_PLAN.md`
- `docs/TASKS_FOUNDATION.md`
- `docs/TASKS_CAPABILITIES.md`
- `docs/TASKS_UI.md`

These documents are the lightweight project memory for handoff, review, and context recovery.

## Backup Worktrees

### Foundation

Path: `../deer-flow-foundation`

Branch: `feature/foundation`

Owns:

- model and provider configuration
- persistence and checkpointer setup
- authentication and account setup behavior
- startup scripts and local/Docker development notes
- operational logs, diagnostics, and environment health

### Capabilities

Path: `../deer-flow-capabilities`

Branch: `feature/teacher-capabilities`

Owns:

- teacher assistant persona and system prompts
- lesson plan and courseware generation workflow
- quiz and paper generation workflow
- assignment grading and learning analysis workflow
- student management workflow
- reusable task templates and skill definitions

### UI

Path: `../deer-flow-ui`

Branch: `feature/teacher-ui`

Owns:

- Chinese interface polish
- workspace landing state
- task entry points and quick actions
- teacher-oriented copywriting
- model selector simplification
- visual layout and responsive checks

## Operating Rules

- Prefer `deer-flow-src/main` for normal development.
- Keep work scoped to a backup worktree only when that worktree is intentionally activated.
- Keep `.env`, `config.yaml`, runtime state, dependency folders, and logs out of Git.
- Before merging between worktrees, run at least `pnpm lint` and `pnpm typecheck` for frontend changes, and the relevant backend checks for backend changes.
- Use `main` as the stable integration baseline until the project has a remote repository and formal branch policy.
