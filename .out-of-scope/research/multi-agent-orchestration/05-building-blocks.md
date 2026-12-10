# How these architectures are built in practice

A "multi-agent architecture" is rarely one artifact. It is a combination of building blocks: instruction files, skills, commands, agent definitions, permissions, hooks or plugins, tool servers, external scripts, and sometimes an SDK. The key distinction is between **soft** blocks (text the model may ignore) and **hard** blocks (code that always runs).

## Building blocks, from soft to hard

| Block | What it is | Role in the architecture | Guarantee |
|---|---|---|---|
| `AGENTS.md` | Instructions always in context | General rules, project map, which flow to follow when | Soft |
| Skills (`SKILL.md`) | Procedures loaded on demand | Reusable workflows ("how to review", "how to release"); can ship scripts | Soft |
| Commands (`/review`) | Prompt templates you trigger | Entry point of a flow; can pick agent and model and run as a subagent | Soft (you trigger it) |
| Agents / subagents | Profile: system prompt, model, permissions | **Roles** (planner, reviewer, explorer) and **context isolation** | Mixed |
| Permissions | allow / deny / ask rules per action | Read-only reviewer, orchestrator limited to some subagents, protected test files | **Hard** |
| Plugins / hooks | Code intercepting events | **Gates**: lint or tests after each edit, block actions, inject context | **Hard** |
| MCP servers / tools | New capabilities | The "senses" of validation: Playwright, browser, docs | Hard (capability) |
| External scripts / CLIs | Bash, Go, Python outside the agent | Outer loop (Ralph), parallel worktrees, CI, headless invocation | **Hard** |
| SDK / framework | Orchestration written in code (LangGraph, Agent SDK, ADK, Sandcastle) | Building a **product** or pipeline with agents | **Hard** |

Recurring principle from the research: **orchestration can be soft, validation must be hard.** "Always run the tests" in `AGENTS.md` is a suggestion; a hook or script that runs the tests is a guarantee.

## Three levels of construction

1. **Configuration** (Markdown plus permissions): covers most cases.
2. **Plugin or hook**: when a deterministic gate is needed.
3. **External script, CLI or SDK**: when the loop must live outside the agent (long runs, parallelism, CI).

## How the surveyed projects are built

| Project | Built as |
|---|---|
| BMAD | Mostly Markdown (personas as agents, workflows, document templates) plus an npx installer |
| Spec Kit | A CLI (`specify`) that installs slash commands, templates and shell scripts into the project |
| oh-my-openagent | A TypeScript OpenCode plugin registering agents, hooks and the `ultrawork` loop |
| Ralph | A bash `while` loop plus `PROMPT.md`; state in files and git |
| Gas Town, claude-squad | Separate CLIs managing tmux, worktrees and multiple agent instances |
| Sandcastle | A TypeScript library; orchestration in your own `run.ts` (see [06-sandcastle.md](06-sandcastle.md)) |
| Anthropic research system, Factory | Orchestration in code, agents as API calls |

## OpenCode V2 primitives

Checked against the OpenCode V2 docs on 2026-12-10: [agents](https://opencode.ai/docs/agents/), [commands](https://opencode.ai/docs/commands/), [skills](https://opencode.ai/docs/skills/), [server plugins](https://opencode.ai/docs/build/plugins/server/).

### Agents

Markdown files in `~/.config/opencode/agents/<name>.md` (global) or `.opencode/agents/<name>.md` (project), or entries under `agents` in `opencode.jsonc`. The body is the system prompt. `mode` is `primary`, `subagent` or `all`. Subagents run with fresh context in child sessions, always in the background, and report to the parent when idle. The parent's `subagent` permission controls which agents it may launch; the built-in `general` subagent cannot launch more subagents.

Example (a read-only reviewer):

```markdown
---
description: Reviews the current diff for correctness and regressions
mode: subagent
model: anthropic/claude-sonnet-5-5#high
permissions:
  - action: edit
    resource: "*"
    effect: deny
---
Review the real git diff, not the author's summary. List findings by
severity with file:line. Skip style.
```

### Commands

Markdown files in `~/.config/opencode/commands/` or `.opencode/commands/`. Frontmatter fields: `description`, `agent`, `model`, `subagent` (run in a background child session). Supports `$ARGUMENTS`, `$1`, `$2`, and shell blocks (`` !`cmd` ``) whose output is inserted before the prompt is submitted. Shell blocks run outside the agent's permission flow.

```markdown
---
description: Review current changes with the reviewer subagent
agent: reviewer
subagent: true
---
Review this diff:
!`git diff`
```

### Skills

`SKILL.md` in a directory under `~/.config/opencode/skills`, `~/.agents/skills`, `~/.claude/skills`, or the project equivalents. A `description` is required for the model to discover it. Supporting scripts and references sit next to `SKILL.md`.

### Plugins and hooks

TypeScript packages with a server part (`Plugin.define({ id, setup(ctx) })`), loaded automatically from `.opencode/plugins/` or listed under `plugins`. Relevant hooks:

- `ctx.tool.hook("execute.before", ...)` and `ctx.tool.hook("execute.after", ...)`: inspect or modify tool calls and results (for example run a typecheck after an edit and surface errors).
- `ctx.session.hook("prompt" | "context" | "compaction" | ...)`: rewrite prompts, system instructions, tools or request options before model calls.
- The plugin context is an OpenCode server client, so a plugin can also drive sessions.

Gap observed: the V2 docs show **no direct equivalent of Claude Code's Stop hook with exit code 2** (refusing "done" and feeding the reason back). In OpenCode that would have to be built in a plugin or an external loop.

### Headless outer loop (illustrative)

```bash
while :; do
  opencode run "$(cat PROMPT.md)"   # one item per iteration, fresh context
  ./run-tests.sh && grep -q DONE plan.md && break
done
```

The exact `opencode run` flags were not checked.

## Relation to this repository

- The manifest already copies `skills/` to `~/.agents/skills/` (read by OpenCode) and `config/opencode/opencode.jsonc`.
- Versioning agents, commands or plugins would mean new manifest entries such as `config/opencode/agents/`, `config/opencode/commands/`, `config/opencode/plugins/`, following `playbooks/add-to-setup.md`.
- Project-level orchestration such as Sandcastle (`.sandcastle/` inside each repo) is not machine configuration; at most it would be a playbook.

None of this has been decided.
