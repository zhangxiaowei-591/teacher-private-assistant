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
- Reworked the workspace welcome copy toward a teacher-private-assistant entry experience.
- Replaced generic quick suggestions with four teacher workflows:
  - lesson plan and courseware
  - quiz and paper generation
  - assignment grading and learning analysis
  - student management and communication support
- Added teacher-assistant positioning to the default lead-agent system prompt.
- Renamed the first teacher quick action from `课件/教案` to `教学设计`.
- Updated the `教学设计` workflow fields to collect 学段学科、教材版本、教材、章节、课时、输出范围、学情基础、更多要求 and multi-select 教学目标侧重.
- Added the bundled `teaching-design` skill so direct teaching-design requests first produce an information confirmation form when required fields are missing.
- Added a frontend interactive teaching-design form with two separate entry paths:
  - clicking the `教学设计` quick action opens a focused dialog instead of inserting raw text into the composer
  - directly submitting an underspecified teaching-design request now stays in the normal chat flow and renders the confirmation form in the message list before any model generation request is sent
- Cleaned the confirmed teaching-design prompt so it contains only the selected/filled values and no table scaffolding, `待补充` placeholders, or fallback field labels.
- Kept the original teaching-design request and confirmed summary visible after form confirmation, while sending the compact model prompt as a hidden message.
- Filtered internal teaching-design control markers from rendered messages.
- Expanded tool/task progress steps by default so teachers can see the workflow while waiting.
- Normalized provider `data_inspection_failed` errors into a Chinese recovery message instead of showing the raw LLM payload.
- Added the frontend scenario layer under `frontend/src/core/scenarios/` so high-frequency task entries can own intent routing, prompt construction, and field inference outside UI components.
- Moved teaching-design pure logic into the scenario layer and kept `TeachingDesignForm` focused on interactive UI.
- Routed both quick-action teaching-design confirmations and in-chat form confirmations through the same hidden model prompt + visible confirmed summary flow.
- Fixed the quick-action confirmation path so it no longer appends a duplicate `教学设计` local user bubble and repeated confirmed-summary assistant message after generation starts.
- Added immediate local teaching-design progress steps, while preserving backend `write_todos` as the source of truth when real task steps arrive.
- Added frontend stream-error formatting for provider data-inspection, quota, auth, and busy errors so raw provider payloads are not shown in toasts.
- Added `teaching-design-optimization` for follow-up requests that optimize an existing 教学设计/教案/学案/作业设计.
- Prevented optimization phrases such as “继续优化这个教案” from reopening the new teaching-design confirmation form.

### Verification

- `make doctor` passed before the model switch.
- `pnpm lint` passed after auth UI localization.
- `pnpm typecheck` passed after auth UI localization.
- `curl -I http://localhost:2026` returned `200 OK`.
- DashScope direct call to `qwen3.5-plus` returned `200`.
- DeerFlow model factory loaded `qwen3.5-plus` and returned a response.
- `git worktree list` now shows only `deer-flow-src` on `main`.
- `git branch --list` now shows only `main`.
- `pnpm lint` passed after the teacher workspace entry update.
- `pnpm typecheck` passed after the teacher workspace entry update.
- `python3 -m py_compile` passed for `lead_agent/prompt.py` with `PYTHONPYCACHEPREFIX=/private/tmp/deerflow-pycache`.
- `git diff --check` passed.
- Browser verification on `http://localhost:2026/workspace/chats/new` showed the teacher welcome copy and four task shortcuts.
- Before the rename, clicking `课件/教案` filled the structured lesson-plan prompt and selected the editable context placeholder.
- A real chat request for an eighth-grade Chinese lesson plan for `《背影》` generated a Markdown lesson-plan artifact.
- `pnpm lint` passed after the `教学设计` prompt update.
- `pnpm typecheck` passed after the `教学设计` prompt update.
- `pnpm lint` passed after adding the interactive teaching-design form.
- `pnpm typecheck` passed after adding the interactive teaching-design form.
- `./.venv/bin/python -m pytest tests/test_skills_bundled.py tests/test_lead_agent_skills.py` passed after adding `teaching-design`.
- Direct skill validation returned `True Skill is valid! teaching-design`.
- `LocalSkillStorage(host_path='../skills').load_skills()` reports `teaching-design` enabled by default.
- `curl -I http://localhost:2026/workspace/chats/new` returned `307 Temporary Redirect` to `/login`, so authenticated browser click verification remains pending.

### Known Gaps

- Full backend and frontend test suites have not been run after the local baseline snapshot.
- Persistent checkpointer/store is not yet configured; thread list may be lost on server restart.
- Some secondary UI surfaces still use DeerFlow generic copy.
- Normal work should continue in `deer-flow-src/main`; create temporary worktrees only for risky isolated experiments.

### Next Step

Continue the first productization iteration in `deer-flow-src/main`:

1. configure persistence/checkpointer
2. visually verify the teacher workspace entry on desktop and mobile
3. test the four teacher task shortcuts in a real chat
4. refine generated output templates for each teacher workflow
