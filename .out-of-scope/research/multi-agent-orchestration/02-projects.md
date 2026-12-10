# Open-source projects and tools

Survey of frameworks and tools for orchestrating multiple LLM agents, as of December 2026: the orchestration model each one uses and how it implements validation or review. Links were checked live (HTTP 200) or came from search results. Some vendor products are **not open source**; the Status column says so.

## 1. Comparison table

| Project | Orchestration model | Validation / review mechanism | Status / notes |
|---|---|---|---|
| [LangGraph](https://github.com/langchain-ai/langgraph) | Stateful graph (nodes, edges, cycles, `Command` handoffs) | Critic node with a back-edge; `interrupt()` for human review; checkpointers | Active. [`langgraph-supervisor`](https://github.com/langchain-ai/langgraph-supervisor-py) unmaintained, [migration guide](https://docs.langchain.com/oss/python/migrate/langgraph-supervisor) to subagents-as-tools with `create_agent`; `langgraph-swarm` effectively frozen |
| [Deep Agents](https://github.com/langchain-ai/deepagents) | Harness: `write_todos` planning, `task` tool subagents, filesystem | Human-in-the-loop approval middleware; configurable review subagents | Active, built on LangGraph |
| [CrewAI](https://github.com/crewAIInc/crewAI) | Role-play Crews (sequential or hierarchical with a manager) plus event-driven [Flows](https://docs.crewai.com/en/concepts/flows) | Task guardrails, `expected_output`, manager judgement, Flow `@router` loops | Active (v1.15.x). Hierarchical delegation problems reported (issue #4783); common advice: sequential Crew inside a Flow |
| [Microsoft Agent Framework](https://github.com/microsoft/agent-framework) | Typed graph workflows plus [prebuilt orchestrations](https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations): Sequential, Concurrent, Handoff, Group Chat, Magentic | Manager progress checks, human-in-the-loop approvals, middleware | 1.0 GA April 2026; succeeds AutoGen and Semantic Kernel |
| [AutoGen](https://github.com/microsoft/autogen) / [Semantic Kernel](https://github.com/microsoft/semantic-kernel) | Conversational group chat / kernel and plugins | Critic agents, termination conditions | Maintenance mode |
| [AG2](https://github.com/ag2ai/ag2) | Community fork of AutoGen; [Group Chat](https://docs.ag2.ai/latest/docs/user-guide/advanced-concepts/orchestration/group-chat/introduction/) patterns; Swarm folded into Group Chat | Reviewer agents, nested chats, `run_iter` for human checks | Active (v1.x) |
| [OpenAI Agents SDK](https://github.com/openai/openai-agents-python) | [Handoffs](https://openai.github.io/openai-agents-python/handoffs/) and [agents-as-tools](https://openai.github.io/openai-agents-python/multi_agent/) | [Guardrails](https://openai.github.io/openai-agents-python/guardrails/) with tripwires; tracing | Active; successor to Swarm |
| [OpenAI Swarm](https://github.com/openai/swarm) | Lightweight handoffs | None | Replaced; educational only |
| [Google ADK](https://github.com/google/adk-python) | LLM delegation plus [Sequential, Parallel and Loop agents](https://adk.dev/agents/workflow-agents/loop-agents/) | LoopAgent: writer and critic repeat until `escalate=True` or `max_iterations` | Active |
| [A2A](https://github.com/a2aproject/A2A) | Agent-to-agent protocol (Agent Cards, Tasks) | Signed Agent Cards | v1.0 March 2026; Agentic AI Foundation (with MCP) |
| [MCP](https://modelcontextprotocol.io/specification/2025-11-25) | Agent-to-tools protocol, not an orchestration model | None | Standard, under AAIF |
| [Claude Agent SDK](https://github.com/anthropics/claude-agent-sdk-python) / [Claude Code subagents](https://code.claude.com/docs/en/sub-agents) | Supervisor with one level of subagents; background and worktree isolation | Read-only reviewer subagents; [hooks](https://code.claude.com/docs/en/hooks) such as `Stop` and `SubagentStop` (exit 2 blocks) | Active |
| [Claude Code agent teams](https://code.claude.com/docs/en/agent-teams) | Lead plus peer teammates, shared task list, mailbox | `TaskCreated`, `TaskCompleted`, `TeammateIdle` hooks as gates; lead approves plans | Experimental, no nested teams |
| [OpenCode agents](https://opencode.ai/docs/agents/) | Primary agents plus subagents in child sessions | Custom reviewer subagents, permissions, plugins | Active; repo at [anomalyco/opencode](https://github.com/anomalyco/opencode) |
| [smolagents](https://github.com/huggingface/smolagents) | `CodeAgent` with `managed_agents`; periodic planning | `final_answer_checks` force retry | Active |
| [Mastra](https://github.com/mastra-ai/mastra) | Workflows plus [supervisor/subagents](https://mastra.ai/docs/subagents); `.network()` deprecated | Scorers (rules or LLM judge), `runEvals` CI gates | 1.0 January 2026 |
| [Pydantic AI](https://github.com/pydantic/pydantic-ai) | [Delegation and programmatic hand-off](https://pydantic.dev/docs/ai/guides/multi-agent-applications/), optional `pydantic-graph` | Typed output, `@output_validator` raising `ModelRetry` | Active |
| [LlamaIndex AgentWorkflow](https://github.com/run-llama/llama_index) | Event-driven Workflows; [handoff](https://developers.llamaindex.ai/python/framework/understanding/agent/multi_agent/) via `can_handoff_to`, orchestrator-as-tools | Reviewer agent in the chain; looping steps | Active |
| [DSPy](https://github.com/stanfordnlp/dspy) | Composed modules (programs, not chats) | `Refine` / `BestOfN` with reward function; GEPA and MIPRO optimizers | Active; validation at optimization time |
| [MetaGPT](https://github.com/FoundationAgents/MetaGPT) | SOP pipeline (PM, Architect, Engineer, QA), publish/subscribe | QA role writes and runs tests | Dormant (last push January 2026) |
| [ChatDev](https://github.com/OpenBMB/ChatDev) | 1.0 chat chain of role pairs; 2.0 YAML/visual workflow platform | Reviewer and tester pairs; configurable nodes | 2.0 January 2026 |
| [CAMEL](https://github.com/camel-ai/camel) | Role-playing pairs; [Workforce](https://docs.camel-ai.org/key_modules/workforce) (coordinator, planner, workers) | Retry, replan, decompose, new worker | Active |
| [Swarms](https://github.com/kyegomez/swarms) | Sequential, Concurrent, AgentRearrange, Hierarchical, MixtureOfAgents, MajorityVoting, GroupChat, router | Voting, aggregator, director review | Active |
| [Agno](https://github.com/agno-agi/agno) | [Teams](https://docs.agno.com/teams/overview): coordinate, route, broadcast, tasks (loop) | Leader checks; tasks mode loops with `max_iterations` | Active |
| [OpenHands](https://github.com/OpenHands/OpenHands) | Agent SDK with `TaskToolSet` subagents | Critic/verification in UI; stuck-loop detection | Active |
| [Aider](https://github.com/Aider-AI/aider) | [Architect/editor](https://aider.chat/docs/usage/modes.html): two models in sequence | Auto lint and test after edits; commit per change, `/undo` | Active; simplest planner/executor split |
| [Roo Code](https://github.com/RooCodeInc/Roo-Code) | [Orchestrator ("boomerang")](https://docs.roocode.com/features/boomerang-tasks): `new_task`, `attempt_completion` returns summary | Debug/test modes as subtasks | Shut down May 15, 2026; archived |
| [Kilo Code](https://github.com/Kilo-Org/kilocode) | Rebuilt on OpenCode server; `task` subagents, Agent Manager with parallel worktrees | Up to 4 parallel versions of a prompt; diff review | Active; Orchestrator mode deprecated. Anaconda acquisition reported by one source only (unverified) |
| [Cline](https://github.com/cline/cline) | Plan/Act modes, `spawn_agent`, Agent Teams | Plan gate; human approves spawns | Active |
| [oh-my-openagent](https://github.com/code-yeongyu/oh-my-openagent) (ex oh-my-opencode) | OpenCode plugin: Prometheus (planner), Atlas (orchestrator), Sisyphus, specialists | `ultrawork` loop until verified; Oracle reviewer | Active; SUL-1.0, not OSI |
| [Ruflo](https://github.com/ruvnet/ruflo) (ex claude-flow) | "Hive-mind" swarm: queens, workers, consensus, shared memory | Consensus/voting; test and review agents | Renamed early 2026 |
| [BMAD Method](https://github.com/bmad-code-org/BMAD-METHOD) | SOP relay of personas; documents are the handoff | Readiness check; story loop with code review; adversarial review | v6 |
| [GitHub Spec Kit](https://github.com/github/spec-kit) | Spec pipeline: constitution, specify, clarify, plan, checklist, tasks, analyze, implement, converge | `/analyze`, `/checklist`, constitution gates, `/converge` | Active, agent-agnostic |
| [Agent OS](https://github.com/buildermethods/agent-os) | v3 is standards injection only | Standards files | v3 dropped its own spec/orchestration in favor of host plan mode |
| [SuperClaude](https://github.com/SuperClaude-Org/SuperClaude_Framework) | Claude Code config: personas, commands, modes | Reflexion-style self-checks | v4.3 |
| [wshobson/agents](https://github.com/wshobson/agents) | Catalog of plugins, agents, orchestrator commands | Review agents; parallel review team plugin | Active |
| [Gas Town](https://github.com/gastownhall/gastown) | Mayor coordinates, Polecat workers in worktrees, Witness and Refinery roles; Beads ledger | Witness supervises; Refinery serializes merges | v1.0 |
| [Vibe Kanban](https://github.com/BloopAI/vibe-kanban) | Kanban board, one worktree per card, ~10 CLIs | "In Review" column, human diff/PR review | Company shut down April 2026; community-maintained |
| [claude-squad](https://github.com/smtg-ai/claude-squad) | tmux plus worktree per agent (TUI) | Human diff review | Active (AGPL-3.0) |
| [Sculptor](https://github.com/imbue-ai/sculptor) | Desktop app, worktree per agent | Spec and TDD skills; "CI babysitter" | Active (MIT) |
| [Sandcastle](https://github.com/mattpocock/sandcastle) | TypeScript library: runs existing agent CLIs in sandboxes, loops, branch strategies | Up to you in code (`sandbox.exec` gates); review templates | Active (MIT). See [06-sandcastle.md](06-sandcastle.md) |
| [Conductor](https://www.conductor.build/) | Parallel agents in worktrees; cloud microVMs | Cross-model review prompts, human review | Closed source |
| [Ralph loop](https://ghuntley.com/ralph/) | `while :; do cat PROMPT.md \| claude -p; done`; state in files and git | Tests as backpressure; [official plugin](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/ralph-loop) uses Stop hook, completion promise, `--max-iterations` | Technique, many implementations |
| [Codex CLI](https://github.com/openai/codex) | Manager/worker subagents; cloud tasks with `--attempts` (best of N) | Human diff review; AGENTS.md | Active; parallel-agent limit unverified |
| Amp ([docs](https://ampcode.com/docs/models-and-subagents)) | Main agent plus Oracle, Librarian, Finder, Task subagents; model per role | Oracle: second opinion from a different model, never edits | Proprietary |
| Devin ([docs](https://docs.devin.ai/work-with-devin/advanced-capabilities)) | Coordinator runs managed Devins in separate VMs | Devin Review on PRs | Proprietary |
| Factory Missions ([docs](https://docs.factory.com/missions/overview)) | Orchestrator, workers (fresh context, tests first), validators per milestone | Validation contract written before features; scrutiny and black-box user-testing validators ([architecture post](https://factory.com/news/missions-architecture)) | Proprietary; clearest published review-loop design |
| Kiro ([docs](https://kiro.dev/docs/specs/)) | Specs (requirements, design, tasks) in parallel dependency waves | EARS requirements become property-based tests; hooks on save, tool use, stop | Proprietary (AWS) |

## 2. Groupings by orchestration paradigm

1. **Supervisor / agents-as-tools.** A lead calls workers as tools; only summaries come back. The 2026 default: LangChain subagents and Deep Agents, OpenAI agents-as-tools, Claude Agent SDK, OpenCode subagents, Mastra, smolagents, Agno coordinate, OpenHands, Cline, Kilo, Codex, Amp. Validation: read-only reviewer subagent or a hook on subagent stop.
2. **Decentralized handoff ("swarm").** The active agent passes control to a peer: OpenAI handoffs, LlamaIndex AgentWorkflow, MAF Handoff, AG2 group chat. Good for staged customer-facing flows, harder to debug. Validation at the edges (guardrails, tripwires).
3. **Explicit graph or workflow.** Developer-written control flow: LangGraph, MAF workflows, CrewAI Flows, Mastra workflows, LlamaIndex Workflows, pydantic-graph, ChatDev 2.0. Review is a critic node with a back-edge and a retry counter; easy to bound and audit.
4. **Deterministic Sequential / Parallel / Loop primitives.** ADK workflow agents, MAF Sequential/Concurrent, Swarms workflows. ADK LoopAgent with `escalate` is the textbook generator-critic loop.
5. **Group chat / manager-moderated conversation.** AutoGen/AG2 GroupChat, MAF Group Chat and Magentic, CAMEL. The manager picks the next speaker and judges completion.
6. **Role-play crews and SOP pipelines.** CrewAI Crews, MetaGPT, ChatDev 1.0, BMAD, CAMEL Workforce. Validation from QA/reviewer roles and document handoffs.
7. **Spec-driven pipelines.** Spec Kit, Kiro, BMAD, Factory's validation contract. Gates before code (clarify, analyze, checklist) and after (converge, property tests).
8. **Parallel worktree fleets.** Vibe Kanban, claude-squad, Sculptor, Conductor, Kilo Agent Manager, Gas Town, Codex cloud, Devin, Sandcastle. Isolation per agent; review mostly human on diffs, sometimes best-of-N.
9. **Persistent loops.** Ralph, oh-my-openagent `ultrawork`, Agno tasks mode, Sandcastle iterations. The same prompt is re-fed until tests or a completion promise pass.
10. **Swarm intelligence / consensus.** Ruflo, Swarms MajorityVoting/MixtureOfAgents. Validation by voting.
11. **Optimization-centric.** DSPy/GEPA optimizes the whole program offline against a metric.

## 3. Trends in 2025-2026

- **Consolidation and deprecation.** AutoGen and Semantic Kernel merged into Microsoft Agent Framework. Swarm replaced by the Agents SDK. `langgraph-supervisor` and `langgraph-swarm` abandoned for plain subagents-as-tools. Roo Code shut down; Vibe Kanban's company folded; Mastra deprecated `.network()`; MetaGPT dormant. Renames: claude-flow to Ruflo, oh-my-opencode to oh-my-openagent, sst/opencode to anomalyco/opencode. A2A and MCP under the Agentic AI Foundation.
- **Dedicated "orchestrator modes" are going away.** Full-tool agents delegate natively through a `task`/`Agent`/`spawn_agent`/`subagent` tool. Subagents exist mainly to isolate context; nesting is usually capped at one level.
- **Validators separated from builders.** The strongest designs (Factory Missions, BMAD adversarial review, Amp Oracle, ADK critic loops) use a different agent, often a different model, with fresh context and no edit rights. Factory writes the acceptance contract before the features.
- **Hooks as deterministic gates.** Claude Code `Stop`/`SubagentStop`/`TaskCompleted`, Kiro hooks, Ralph's Stop-hook loop, OpenAI tripwires move "is it done?" out of the prompt and into code.
- **Spec-driven development went mainstream, then got absorbed** into the host agent's plan mode (Agent OS v3).
- **Parallel agents in worktrees are standard**, built into Claude Code, Codex, Kilo and Cline; standalone wrappers compete on review UX, cloud sandboxes and best-of-N.
- **Model per role**: strong orchestrator and validator, cheaper workers.
- **External state over context**: plans, todos, validation contracts, Beads, "git is the memory".
