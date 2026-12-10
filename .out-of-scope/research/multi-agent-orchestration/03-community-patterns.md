# Community patterns: forums and engineering blogs

Practitioner knowledge on multi-agent orchestration and validation loops: influential posts, engineering write-ups and forum threads (Hacker News, Reddit). Focus on named patterns and debates rather than frameworks. URLs came from search results; the few unverifiable claims are listed at the end.

## 1. Catalog of named patterns

### Anthropic, "Building effective agents" (Schluntz and Zhang, Dec 2024)

[anthropic.com/research/building-effective-agents](https://www.anthropic.com/research/building-effective-agents). Separates **workflows** (code decides the path) from **agents** (the model decides).

- **Augmented LLM**: one call with retrieval, tools and memory. The building block.
- **Prompt chaining**: fixed sequence of calls with programmatic gates between steps.
- **Routing**: classify the input, send it to a specialized prompt or model.
- **Parallelization**: *sectioning* (independent subtasks) or *voting* (same task several times).
- **Orchestrator-workers**: a central LLM decides subtasks at runtime and merges results ([cookbook](https://platform.claude.com/cookbook/patterns-agents-orchestrator-workers)).
- **Evaluator-optimizer**: one call generates, another critiques, in a loop. Best when criteria are clear and critique measurably helps ([cookbook](https://platform.claude.com/cookbook/patterns-agents-evaluator-optimizer)).

### Other patterns

| Pattern | Description | Source |
|---|---|---|
| Lead agent + parallel research subagents + citation pass | Opus lead with Sonnet subagents scored 90.2% above a single agent on Anthropic's internal research eval. Token usage explained 80% of variance on BrowseComp; ~15x the tokens of a chat | [Anthropic, multi-agent research system](https://www.anthropic.com/research/multi-agent-research-system) (Jun 2025) |
| Manager (agents-as-tools) vs decentralized handoffs | "Maximize a single agent's capabilities first"; split only when prompt logic gets too complex or tools overlap | [OpenAI, A practical guide to building agents](https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/) |
| Single-threaded linear agent + history compressor | "Share full agent traces"; "actions carry implicit decisions" | [Cognition, Don't Build Multi-Agents](https://cognition.com/blog/dont-build-multi-agents) |
| Clean-context review loop / "smart friend" / map-reduce-and-manage | Many agents contribute intelligence, only one writes. Devin Review still finds ~2 bugs per Devin PR (~58% severe); works best when the reviewer shares no context with the coder | [Cognition, Multi-Agents: What's Actually Working](https://cognition.com/blog/multi-agents-working) (Apr 2026) |
| Initializer agent + incremental coding agent | First session writes a JSON feature list (`passes:false`), `init.sh`, `claude-progress.txt`; each later session does one feature, verifies end-to-end in a browser, commits | [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents) (Nov 2025) |
| Planner / Generator / Evaluator with "sprint contracts" | GAN-inspired; evaluator drives the app via Playwright with hard thresholds. 6 h and $200 vs 20 min and $9 solo, clearly better output. Coins "context anxiety" | [Anthropic, Harness design for long-running apps](https://www.anthropic.com/research/harness-design-long-running-apps) (Mar 2026) |
| Context engineering toolkit | Compaction, structured note-taking, subagents returning 1-2k-token summaries, just-in-time retrieval, "context rot" | [Anthropic, Effective context engineering](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents) (Sep 2025) |
| Explore, plan, code, commit; one Claude writes, another reviews; worktrees; headless fan-out | Current docs drop "subagents protect context" and "delegate for a better answer"; a fresh reviewer helps because it has not seen your reasoning; "skip style" in review prompts | [Claude Code best practices (article)](https://www.anthropic.com/research/claude-code-best-practices), [current docs](https://code.claude.com/docs/en/best-practices) |
| Ralph Wiggum loop | `while :; do cat PROMPT.md \| claude-code ; done`. One item per loop, fresh context, specs and `fix_plan.md` reloaded each iteration. Subagents fan out, but only one runs build and tests ("back pressure"). Deliberately monolithic | [Geoffrey Huntley, Ralph](https://ghuntley.com/ralph/) (Jul 2025) |
| 12-Factor Agents / micro-agents | Own your context window and control flow; small agents of 3-10 (at most ~20) steps inside a mostly deterministic DAG | [HumanLayer, 12-factor-agents](https://github.com/humanlayer/12-factor-agents) |
| Research, Plan, Implement with Frequent Intentional Compaction | Keep context at 40-60%; research subagents explore; humans review research and plan rather than code ("a bad line of research... thousands of bad lines of code") | [Dex Horthy, Advanced context engineering](https://www.humanlayer.com/blog/advanced-context-engineering) |
| Designing agentic loops | Clear goal, tools, sandbox with YOLO mode and tightly scoped credentials | [Simon Willison](https://simonwillison.net/2025/Sep/30/designing-agentic-loops/) |
| Parallel coding agent lifestyle / "send out a scout" | Parallelize research, proofs of concept, "how does X work", small maintenance. Review is the bottleneck | [Simon Willison](https://simonwillison.net/2025/Oct/5/parallel-coding-agents/), [HN thread](https://news.ycombinator.com/item?id=45489884) |
| Gas Town / Beads | Orchestrator for 20-30 Claude Code instances: Mayor, ephemeral "polecat" workers, Refinery serializes merges, Witness/Deacon keeps workers moving. GUPP ("if there is work on your hook, you must run it"). State in git-backed Beads, sessions are cattle. Expensive and chaotic by the author's own account | [Steve Yegge, Welcome to Gas Town](https://steve-yegge.medium.com/welcome-to-gas-town-4f25ee16dd04) (Jan 2026), [HN thread](https://news.ycombinator.com/item?id=46458936) |
| Harness engineering (Hashimoto) | Every agent mistake gets a permanent fix: an `AGENTS.md` line or a verification script | [Mitchell Hashimoto, My AI Adoption Journey](https://mitchellh.com/writing/my-ai-adoption-journey) |
| Harness engineering (OpenAI) | ~1M lines with no human-written code. Short `AGENTS.md` as a map, `docs/` as system of record, custom linters whose messages say how to fix, agent-to-agent review loops ("effectively a Ralph Wiggum Loop"), "garbage collection" agents for drift | [OpenAI, Harness engineering](https://openai.com/index/harness-engineering/) |
| Failure isolation in subagents | Retry-heavy subtasks in a subagent that reports only success plus a summary of failures; shared (virtual) filesystem between tools and subagents | [Armin Ronacher, Agent Design Is Still Hard](https://lucumr.pocoo.org/2025/11/21/agents-are-hard/) |
| TDD-constrained "genie" | Plan file, one test at a time, Tidy First. Warning signs: loops, unrequested features, deleted or disabled tests | [Kent Beck, Augmented Coding](https://newsletter.kentbeck.com/p/augmented-coding-beyond-the-vibes), [Genie Wants to Leap](https://newsletter.kentbeck.com/p/genie-wants-to-leap) |
| Critique shadowing / binary LLM-as-judge | Expert labels pass/fail with written critiques; judge prompt iterated until it agrees; report TPR and TNR; hold out a test set | [Hamel Husain, Using LLM-as-a-Judge](https://hamel.dev/blog/posts/llm-judge/index.html) |
| LLM-evaluator choices | Direct scoring for objective criteria, pairwise for subjective; prefer binary; biases: position, verbosity, self-preference | [Eugene Yan, LLM-Evaluators](https://eugeneyan.com/writing/llm-evaluators) |
| Vendor pattern taxonomies | Microsoft: sequential, concurrent, group chat (incl. maker-checker), handoff, magentic. Google: sequential, parallel, loop, review-and-critique, iterative refinement, coordinator, hierarchical, swarm, ReAct, human-in-the-loop | [Azure orchestration patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns), [Google Cloud design patterns](https://docs.cloud.google.com/architecture/choose-design-pattern-agentic-ai-system) |
| Context failure modes | Poisoning, distraction, confusion, clash | [Drew Breunig, How Long Contexts Fail](https://www.dbreunig.com/2025/06/22/how-contexts-fail-and-how-to-fix-them.html), [How to Fix Your Context](https://www.dbreunig.com/2025/06/26/how-to-fix-your-context.html) |

## 2. Main debates

### Single agent vs multi-agent

Cognition and Anthropic published opposite-sounding posts in the same week of June 2025. [LangChain's synthesis](https://www.langchain.com/blog/how-and-when-to-build-multi-agent-systems) became the consensus reading: both say context engineering is the core problem, and multi-agent systems that mostly **read** are far easier than ones that **write**. An [HN commenter](https://news.ycombinator.com/item?id=45097335) noted the posts mostly agree and define "multi-agent" differently.

Every vendor guide (OpenAI, Google, Microsoft) says to start with one agent and split only with evidence. Cognition's [2026 follow-up](https://cognition.com/blog/multi-agents-working) softens without reversing: swarms of parallel writers still fail; what works is a single writer helped by reviewers or advisors, or a manager doing map-reduce.

### Context isolation: feature or bug?

The [HN thread on "Don't Build Multi-Agents"](https://news.ycombinator.com/item?id=45096962) states the tension: isolation (a) keeps a subagent's trial and error out of the caller's context and (b) keeps the caller's framing from biasing the subagent. Point (b) is the case for fresh-context critics and against fresh-context implementers. Landing: isolation is good for search and review, bad for work that makes design decisions others depend on. A Reddit post, ["Sub-agents are context isolation, not parallelism"](https://www.reddit.com/r/ClaudeAI/comments/1v744d1/subagents_are_context_isolation_not_parallelism/), argues the return contract matters more than the prompt.

### Parallel writers vs readers

Broad agreement: readers (search, research, triage, review) parallelize well; writers need separate checkouts, non-overlapping tasks and a serialized merge. Yegge's Refinery exists for the merge queue problem. Willison and Hashimoto describe parallel work as mostly research and low-stakes chores, with human review attention as the real limit.

### When subagents help

Reported benefits: keeping bulky tool output out of the main context; retrying failing subtasks in isolation (Ronacher); breadth-first research (Anthropic); independent review.

Reported failures: invisible drift between planning and implementation ([r/ClaudeAI](https://www.reddit.com/r/ClaudeAI/comments/1mqbc2q/i_dont_use_subagents_because/)); role-play "software teams" that do not beat one good context ([thread](https://www.reddit.com/r/ClaudeAI/comments/1u3itwx/been_running_a_software_team_of_claude_code/)); Ronacher found subagents unhelpful outside investigative tasks and often preferred a fresh session plus a Markdown handoff ([Things that didn't work](https://lucumr.pocoo.org/2025/7/30/things-that-didnt-work/)).

### Cost

Anthropic: ~4x tokens for an agent, ~15x for multi-agent, versus chat; the Planner/Generator/Evaluator harness cost ~20x a solo run. Reddit reports fan-out burning usage limits because each subagent re-reads context and the parent re-reads results ([when not to let Claude Code spin up subagents](https://www.reddit.com/r/ClaudeAI/comments/1uhbceu/i_finally_figured_out_when_to_not_let_claude_code/), [subagents rarely pay off with cache reads](https://www.reddit.com/r/ClaudeCode/comments/1ur70w0/where_do_subagents_actually_pay_off_in_typical/)). Anthropic's current docs agree subagents cost tokens and time and do not give a smarter answer.

### Is self-review real?

Anthropic: agents "confidently praise" their own work; tuning a separate skeptical evaluator is far easier than making the generator self-critical, yet the out-of-the-box QA agent "talked itself into" approving bugs. Cognition: self-review is "so stupid it shouldn't work" but catches real bugs, especially with clean context. Husain and Yan: judges need calibration against human labels.

### TDD inside the agent loop

Beck enforces TDD with close supervision. Birgitta Böckeler's small experiment ([TDD in the agent loop: theater or value?](https://martinfowler.com/articles/exploring-gen-ai/tdd-in-the-agent-loop.html)) found no quality gain, 3-8.5x the tokens and faked red steps; she now monitors outcomes with mutation testing and static analysis. Paul Hammant's [synthesis](https://paulhammant.com/2026/10/14/red-green-refactor-moves-into-the-harness/): red-green moves from the prompt into the harness (CI checks that new tests fail on the previous commit, plus mutation testing).

### Scaffolding goes stale

Anthropic dropped context resets with Opus 4.5 and sprints with 4.6: "every component in a harness encodes an assumption about what the model can't do", so remove components one at a time. Claude Code's docs now have a "what you can stop doing" list.

## 3. Heuristics repeated across sources

1. **Start simple**: one call, then one agent with tools, then multiple agents only once you can measure the gain.
2. **One writer.** Parallelize reads; serialize writes or isolate them in worktrees with a merge step.
3. **Give the agent a pass/fail check it can run**: tests, build exit code, linters, screenshots, browser end-to-end. The verifier, not the prompt, is the main lever.
4. **Separate generator from evaluator**: fresh context, limited tools (read-only reviewer), tuned to be skeptical, explicit criteria, hard thresholds, "skip style", capped iterations with a defined outcome at the cap.
5. **Brief delegated tasks fully**: objective, output format, tools, boundaries, effort budget; ask for short summaries back.
6. **State on disk, not in context**: spec, plan, feature list (JSON is rewritten less than Markdown), progress notes, git commits.
7. **One item per loop or session**, small focused agents; watch context utilization, not the window limit.
8. **Watch for cheating**: deleted or disabled tests, placeholders, tautological tests, early victory. Counter with immutable test lists, separate verifiers, mutation testing.
9. **Turn every recurring failure into a permanent fix**: an `AGENTS.md` line or, better, a lint whose message says how to fix it. Keep `AGENTS.md` short, a map not a manual.
10. **Spend human attention where leverage is highest**: research and plans before code.
11. **Evals early and small**: ~20 real cases, binary judgements with critiques, judges validated against an expert, keep reading traces.
12. **Scale effort to the task**: explicit rules on subagent count and tool-call budgets (Anthropic: 1 agent for simple facts, 2-4 for comparisons, 10+ only for complex research).

## Unverified

- No Lobsters or r/LocalLLaMA thread worth citing was found.
- No standalone Beads post was searched; it is covered only inside the Gas Town article.
- A Hashimoto "agent psychosis" quote appeared only in a secondary source and was left out.
