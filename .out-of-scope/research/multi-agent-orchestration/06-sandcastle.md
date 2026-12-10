# Case study: Sandcastle

[mattpocock/sandcastle](https://github.com/mattpocock/sandcastle), by Matt Pocock (AI Hero). MIT, TypeScript, created March 2026, ~9.5k stars, last push 2026-12-09 (checked 2026-12-10). Published docs: [aihero.dev/sandcastle](https://www.aihero.dev/sandcastle); source docs in [`docs/guide`](https://github.com/mattpocock/sandcastle/tree/main/docs/guide).

## What it is

A **TypeScript library that orchestrates, in code, the coding agents you already use** (Claude Code, Codex, OpenCode, GitHub Copilot CLI, Cursor, Pi). It does not define agents of its own: it starts your agent CLI headless **inside a sandbox** and brings its commits back to your repo.

The problem ([Why Sandcastle](https://github.com/mattpocock/sandcastle/blob/main/docs/guide/why-sandcastle.md)): an unattended agent either stops at its first command waiting for approval, or, if everything is approved, can reach your SSH keys, other repos and processes. The sandbox makes "YOLO mode" safe, matching [Willison's advice on agentic loops](https://simonwillison.net/2025/Sep/30/designing-agentic-loops/).

## Concepts

```ts
await run({
  agent: opencode("..."),        // agent provider (swappable)
  sandbox: docker(),             // or bwrap, seatbelt, podman, e2b, modal, sprites, vercel, daytona, cloudflare, noSandbox
  promptFile: ".sandcastle/prompt.md",
  maxIterations: 10,
  branchStrategy: { type: "merge-to-head" },
});
```

| Concept | What it does | Pattern from the research |
|---|---|---|
| Agent provider | Knows how to start one agent CLI and parse its output | Agent-agnostic harness |
| Sandbox provider | Container, OS process sandbox (Bubblewrap, Seatbelt), or cloud VM | Sandboxed autonomy |
| Iteration | One agent invocation from start to exit, always with fresh context | **Ralph loop** built in |
| Task + issue tracker | The prompt says where work is: `TODO.md`, GitHub Issues (`gh`), Beads (`bd`), or custom; one task per iteration | State on disk / in git |
| Completion signal | Loop stops when output contains `<promise>COMPLETE</promise>` (configurable) | Ralph "completion promise" |
| Idle / completion timeouts, `AbortSignal` | Kill stuck agents; handle agents that finished but whose process hangs | Bounded loops |
| Branch strategy | `head`, `merge-to-head` (temporary branch merged at the end), `branch` (for a PR) | Isolated writers in worktrees |
| Hooks | `host.onWorktreeReady`, `host.onSandboxReady`, `sandbox.onSandboxReady` | **Setup only** (install deps, write `.env`), not validation gates |
| `createSandbox()` + `sandbox.exec()` | Several agent runs in one sandbox, with shell commands between them | Where a **hard gate** goes |
| `createWorktree()` | Worktree that outlives sandboxes | Hand one worktree to several sandboxes |
| Session resume / fork | Continue or branch an agent's conversation | Plan then build in the same session |
| Structured output | Agent returns data instead of text | Orchestrator can validate with a schema |

Implement, deterministic test, review chain from [Beyond run()](https://github.com/mattpocock/sandcastle/blob/main/docs/guide/beyond-run.md):

```ts
await sandbox.run({ agent: claudeCode("opus"), promptFile: ".sandcastle/implement.md", maxIterations: 5 });
const tests = await sandbox.exec("npm test");
if (tests.exitCode !== 0) throw new Error(`Tests failed:\n${tests.stdout}`);
await sandbox.run({ agent: claudeCode("sonnet"), prompt: "Review the changes and fix any issues." });
```

## Init templates

From [Loops, tasks and timeouts](https://github.com/mattpocock/sandcastle/blob/main/docs/guide/loops-tasks-and-timeouts.md):

| Template | Pattern |
|---|---|
| `blank` | Your own workflow |
| `simple-loop` | Ralph |
| `sequential-reviewer` | Evaluator-optimizer: review after each task |
| `parallel-planner` | Orchestrator-workers: plan parallel tasks, one branch each, then merge |
| `parallel-planner-with-review` | As above, with a review per branch |

## How the project uses itself

[`.sandcastle/run.ts`](https://github.com/mattpocock/sandcastle/blob/main/.sandcastle/run.ts) runs up to 10 cycles of:

1. **Planner** (Opus): reads issues, picks parallelizable ones, returns JSON inside `<plan>`, **validated with zod**; the script aborts if missing.
2. **Implementers**, up to 4 in parallel, each in a Docker sandbox on its own branch. The prompt asks for TDD (red, green, refactor), `typecheck` and `test` before committing, and a single task.
3. **Reviewer** per branch, fresh context, given the **real diff** (`git diff main..HEAD`) and the issue via shell expressions.
4. **Merger**: one agent merges all finished branches and resolves conflicts.

The script decides whether to review or merge by **asking git** (`git rev-list --count HEAD..branch`), not by trusting what the agent reported.

The repo also keeps an [`.out-of-scope/`](https://github.com/mattpocock/sandcastle/tree/main/.out-of-scope) directory documenting rejected features and why, so agents (and people) do not reopen settled questions.

## Assessment against the research

Strengths:
- The sandbox solves safe autonomy.
- Fresh-context loop with state in git and issues matches Anthropic, Huntley and Horthy.
- Writers isolated in worktrees with a single serialized merge step.
- Orchestration is deterministic code; the flow does not depend on the model obeying.
- The reviewer has clean context and reads the diff, not the author's summary.
- Vendor-agnostic, so a different model family can review.

Gaps, at least in the project's own `run.ts` (all fixable in a few lines, not library limitations):
- **Validation is soft**: "run typecheck and tests" is in the prompt; the script does not call `sandbox.exec("npm test")` before merging.
- **Same model reviews** (Opus reviewing Opus); cross-family verification pays more.
- **The reviewer edits** and focuses on clarity and simplification, not correctness; closer to a refactorer than a skeptical verifier.
- **Completion is self-declared** via the completion signal.
- **An LLM resolves merge conflicts** with no test gate after the merge.

## Notes for this machine

- WSL2 Linux: `bwrap()` (Bubblewrap, no Docker needed) or `docker()`.
- OpenCode provider: `opencode("model", { agent: "build", variant: "high" })`; login through `OPENCODE_API_KEY` in `.sandcastle/.env` (a secret: filled in by the user, never read or committed by an agent). See [Run Sandcastle with OpenCode](https://github.com/mattpocock/sandcastle/blob/main/docs/guide/guide-opencode.md).
- Sandcastle is per project (`.sandcastle/` in each repo), not machine configuration.
