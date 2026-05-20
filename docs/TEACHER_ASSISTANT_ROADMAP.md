# Teacher Assistant Roadmap

This roadmap keeps the project aligned when development continues across multiple Codex windows.

## North Star

Build a teacher private assistant on top of DeerFlow that helps teachers complete high-frequency work before building a full business platform.

Initial focus:

1. lesson plan and courseware preparation
2. quiz and paper generation
3. assignment grading and learning analysis
4. student management and communication support

## Current Baseline

- DeerFlow runs locally through `make dev`.
- Local access is `http://localhost:2026`.
- DashScope OpenAI-compatible model access works with `qwen3.5-plus`.
- First-pass Chinese auth and metadata text is in place.
- Local secrets and runtime config are untracked.
- Normal development now continues in `deer-flow-src/main`.
- Multiple Codex windows should use task context docs instead of long-running parallel worktrees.

## Phase 1: Foundation Stabilization

Goal: make the current runnable system reliable enough for iterative product work.

Tasks:

- document local startup and model configuration
- configure persistent thread/checkpoint storage
- keep model/provider settings reproducible without committing secrets
- localize critical errors and auth flows
- define a simple verification checklist for each iteration

Exit criteria:

- app can restart without losing essential user/thread state
- model selection defaults to the DashScope model
- a new Codex window can recover context from docs in under 5 minutes

## Phase 2: Teacher Assistant Shell

Goal: make DeerFlow feel like a teacher assistant instead of a generic super-agent app.

Tasks:

- replace generic workspace welcome copy
- add four teacher task entry points
- simplify or hide technical model controls where appropriate
- localize high-frequency UI text
- add teacher-oriented starter prompts

Exit criteria:

- a teacher can open the app and immediately choose a teaching task
- first-run and login flows are understandable in Chinese
- the default assistant identity is education-focused

## Phase 3: Core Teacher Capabilities

Goal: build the first useful task workflows.

Priority order:

1. lesson plan and courseware outline generation
2. quiz and paper generation
3. assignment grading and learning analysis
4. student management and parent communication drafts

Exit criteria:

- each task has a structured input pattern
- each task has a repeatable output template
- generated outputs are useful enough for a teacher to edit directly

## Phase 4: Knowledge And Templates

Goal: turn the assistant from a generic model wrapper into a teacher-specific tool.

Tasks:

- connect local教材/需求文档 material as reference context
- create reusable teaching templates
- add retrieval or file-grounded workflows where needed
- build quality checks for hallucination-prone outputs

## Phase 5: Platform Integration

Goal: connect with enterprise systems after the assistant core is proven.

Later integrations:

- existing question bank
- assignment and learning data
- student profile and class management data
- enterprise login and permission model
- resource saving and asset management

## Near-Term Next Iteration

Start with Phase 1 and Phase 2 together:

- make persistence reliable
- improve the workspace entry experience
- add four teacher task shortcuts
- update the default assistant prompt/persona
