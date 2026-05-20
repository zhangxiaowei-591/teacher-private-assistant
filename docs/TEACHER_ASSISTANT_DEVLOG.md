# Teacher Assistant Devlog

This file records implementation progress, verification, and the next useful step.

## 2026-05-20

### Completed

- Extracted and initialized the DeerFlow source tree in `deer-flow-src`.
- Installed local development dependencies.
- Ran DeerFlow locally at `http://localhost:2026`.
- Created the first admin account through the app UI.
- Configured DashScope OpenAI-compatible model access.
- Verified `qwen3.5-plus` directly through the provider API.
- Verified `qwen3.5-plus` through DeerFlow's model factory.
- Localized the initial auth/setup page and login page copy.
- Changed global metadata title/description to teacher assistant copy.
- Created local baseline commit `3ffb3c0`.
- Initially evaluated temporary isolation worktrees, then adopted one-main-branch development.
- Added task-specific context files for future focused Codex windows:
  - `TASKS_FOUNDATION.md`
  - `TASKS_CAPABILITIES.md`
  - `TASKS_UI.md`
- Removed the backup worktree folders after the user selected one-main-branch development.
- Pruned stale Git worktree metadata.
- Deleted the old backup feature branches:
  - `feature/foundation`
  - `feature/teacher-capabilities`
  - `feature/teacher-ui`

### Verification

- `make doctor` passed before the model switch.
- `pnpm lint` passed after auth UI localization.
- `pnpm typecheck` passed after auth UI localization.
- `curl -I http://localhost:2026` returned `200 OK`.
- DashScope direct call to `qwen3.5-plus` returned `200`.
- DeerFlow model factory loaded `qwen3.5-plus` and returned a response.
- `git worktree list` now shows only `deer-flow-src` on `main`.
- `git branch --list` now shows only `main`.

### Known Gaps

- Full backend and frontend test suites have not been run after the local baseline snapshot.
- Persistent checkpointer/store is not yet configured; thread list may be lost on server restart.
- Many non-auth UI surfaces still use DeerFlow generic copy.
- Normal work should continue in `deer-flow-src/main`; create temporary worktrees only for risky isolated experiments.

### Next Step

Start the first productization iteration in `deer-flow-src/main`:

1. configure persistence/checkpointer
2. localize core workspace entry copy
3. add four teacher task shortcuts
4. update the assistant persona toward teacher workflows
