# Teacher Capability Tasks

Use this file as the entry point for a Codex window focused on teacher-assistant capabilities.

## Scope

Capability work turns the generic DeerFlow agent into a teacher super-agent.

Owns:

- teacher assistant persona and system prompts
- lesson plan and courseware generation workflow
- quiz and paper generation workflow
- assignment grading and learning analysis workflow
- student management and communication workflow
- reusable task templates and skill definitions

## Current Priorities

1. Define the default teacher-assistant persona.
2. Add four task templates:
   - lesson plan/courseware preparation
   - quiz and paper generation
   - assignment grading and learning analysis
   - student management and communication
3. Make outputs structured enough for direct teacher editing.
4. Reuse DeerFlow skill/tool patterns instead of inventing a parallel framework.

## Constraints

- Start with prompt/template workflows before integrating enterprise systems.
- Do not connect real student data or business platforms yet.
- Prefer Markdown/structured text outputs for the MVP.

## Next Action

Find DeerFlow's lead-agent prompt and task-template surfaces, then propose the smallest implementation for the four teacher workflows.
