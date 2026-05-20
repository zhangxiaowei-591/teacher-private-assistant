# Teacher Assistant Decisions

This file records durable project decisions so future windows do not need to re-litigate them.

## 2026-05-20: Use DeerFlow As The Base

Decision: build on top of DeerFlow instead of starting a custom app from scratch.

Reasoning:

- DeerFlow already provides a working frontend, backend gateway, agent runtime, model configuration, tools, skills, memory concepts, and auth surface.
- The first target is a teacher super-agent, not a full business platform.
- Running DeerFlow early gives a concrete system to modify and verify.

Rejected:

- Build a new full-stack app first. Rejected because it delays validating teacher workflows.
- Start with enterprise platform integration. Rejected because core assistant value is not proven yet.

## 2026-05-20: Use DashScope OpenAI-Compatible Access

Decision: use 阿里云 DashScope through the OpenAI-compatible endpoint.

Current local model:

- `qwen3.5-plus`
- base URL: `https://dashscope.aliyuncs.com/compatible-mode/v1`

Reasoning:

- It works with DeerFlow's existing `langchain_openai:ChatOpenAI` configuration path.
- Direct API test succeeded for `qwen3.5-plus`.
- DeerFlow model factory invocation succeeded with the local config.

Rejected:

- `qwen-plus`. Rejected because the provided key returned `Model.AccessDenied` for that model.

Security note:

- Real API keys live only in `.env`.
- Do not commit `.env`, `config.yaml`, or `frontend/.env`.

## 2026-05-20: Mainline-First Development

Decision: normal development continues in `deer-flow-src/main`; multiple Codex windows use task context docs instead of long-running parallel worktrees.

Reasoning:

- A single Codex-led development lane does not need long-running parallel feature branches by default.
- Mainline-first reduces merge overhead.
- Context growth is handled with project docs and task-specific windows, not mandatory branch splitting.

Use temporary worktrees only when:

- testing a risky refactor
- comparing two implementation approaches
- isolating a large UI or backend experiment
- giving a separate Codex window a clean bounded workspace

Rejected:

- Keep three long-running parallel worktrees active for every iteration. Rejected because it increases sync and merge overhead without enough benefit at this stage.

Implementation note:

- The old backup worktree folders and branches were removed after the user confirmed the mainline-first workflow.
- Future worktrees should be short-lived and deleted after merge or abandonment.

## 2026-05-20: Context Is Managed By Docs, Not Long Chat History

Decision: maintain short project context docs as the durable handoff mechanism.

Required context docs:

- `TEACHER_ASSISTANT_ROADMAP.md`
- `TEACHER_ASSISTANT_DECISIONS.md`
- `TEACHER_ASSISTANT_DEVLOG.md`
- `TEACHER_ASSISTANT_WORKTREE_PLAN.md`
- `TASKS_FOUNDATION.md`
- `TASKS_CAPABILITIES.md`
- `TASKS_UI.md`

Reasoning:

- Chat context will grow and eventually compact.
- New windows need a concise entry point.
- The project needs a reviewable record of decisions and iteration state.
