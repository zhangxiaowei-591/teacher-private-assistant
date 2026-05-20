# Foundation Tasks

Use this file as the entry point for a Codex window focused on foundation work.

## Scope

Foundation work keeps the DeerFlow base reliable for teacher-assistant development.

Owns:

- model/provider configuration
- persistence and checkpointer setup
- authentication and account setup behavior
- startup scripts and local/Docker development notes
- logs, diagnostics, and environment health

## Current Priorities

1. Configure persistent thread/checkpoint storage so restarts do not lose essential state.
2. Document local startup, model configuration, and restart steps.
3. Keep DashScope `qwen3.5-plus` as the default local model without committing secrets.
4. Add a short verification checklist for each iteration.

## Constraints

- Work in `deer-flow-src/main` unless a risky experiment needs an isolated worktree.
- Never commit `.env`, `frontend/.env`, `config.yaml`, logs, dependency folders, or runtime state.
- Preserve the currently working `http://localhost:2026` local flow.

## Next Action

Investigate DeerFlow persistence/checkpointer configuration and implement the smallest durable local SQLite setup.
