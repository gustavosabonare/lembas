# Multi-agent orchestration and validation loops: research notes

Research done on 2026-12-10: four parallel web surveys (academic papers, open-source projects, practitioner forums and blogs, validation loops) plus follow-ups on how these architectures are built in practice, the Sandcastle project, and how agents pass control between steps.

**This is research, not a decision.** Nothing here has been adopted in this setup. Decisions, if any, go in `docs/adr/`.

## Files

| File | Contents |
|---|---|
| [01-papers.md](01-papers.md) | Academic literature: orchestration topologies, self-correction and verification loops, key empirical findings |
| [02-projects.md](02-projects.md) | Open-source frameworks and tools: orchestration model and review mechanism of each, grouped by paradigm, 2025-2026 trends |
| [03-community-patterns.md](03-community-patterns.md) | Named patterns from practitioners (Anthropic, Cognition, OpenAI, Huntley, Horthy, Willison, Yegge...), main debates, repeated heuristics |
| [04-validation-loops.md](04-validation-loops.md) | Taxonomy of validation loops by signal source, anti-patterns and failure modes, a layered verification stack |
| [05-building-blocks.md](05-building-blocks.md) | How these architectures are built in practice: AGENTS.md, skills, commands, agents, permissions, hooks/plugins, MCP, scripts, SDKs. OpenCode V2 examples |
| [06-sandcastle.md](06-sandcastle.md) | Case study: Matt Pocock's Sandcastle library, assessed against the research |
| [07-agent-communication.md](07-agent-communication.md) | Do subagents report back to the orchestrator or call the next step themselves? |

## Summary

1. **Two independent questions.** Every multi-agent architecture answers (a) who decides the flow and how agents are connected (orchestration) and (b) where the signal that the work is correct comes from (validation). Getting (b) wrong costs more than getting (a) wrong.
2. **Self-correction needs an outside signal.** The most stable finding in the literature: the same model reflecting on its own output, by prompting alone, is unreliable and can make correct answers wrong. Tests, execution, tools, or a verifier from a different model family work.
3. **Independence beats agent count.** Verification helps when the verifier is decorrelated from the author: fresh context, different model family, independent checks. Homogeneous peers tend to agree rather than catch errors.
4. **Many multi-agent gains vanish at equal compute.** Single agents match or beat multi-agent systems on many tasks when token budgets are equal. Multi-agent pays off on parallel, decomposable, read-heavy work (research, search, review); it hurts on sequential, tightly coupled work.
5. **One writer, many readers.** Practitioners converge on parallel readers (search, research, review) and a single writer, or writers isolated in worktrees with a serialized merge.
6. **Orchestration can be soft, validation must be hard.** A rule in a prompt is a suggestion; a hook, script or CI check is a guarantee. Deterministic gates (lint, types, tests, Stop hooks, CI) are the main lever.
7. **State on disk, not in context.** Specs, plans, task lists, progress notes, git commits. Fresh-context iterations (the Ralph loop) re-read them each time.
8. **Scaffolding goes stale.** Every harness component encodes an assumption about what the model cannot do; re-test and remove components as models improve.

## Verification notes

- Links were checked during research (HTTP checks, arXiv API, or search results). Exceptions are flagged in each file.
- 2026 papers were checked at the abstract level only; numbers quoted from them come from abstracts.
- Cross-model review figures (multi-review, cross-model-review) are self-reported by small open-source projects, not peer reviewed.
- The tool ecosystem changes fast; project status is as of December 2026.
