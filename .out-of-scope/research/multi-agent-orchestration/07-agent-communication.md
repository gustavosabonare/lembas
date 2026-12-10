# Do subagents report to the orchestrator or call the next step?

Both exist. The question that separates the models is **who decides the next step**: an orchestrator LLM, the agent itself, or deterministic code.

## Four ways to pass control

| Model | Who decides the next step | Where the result goes | Examples |
|---|---|---|---|
| Hub-and-spoke (agents-as-tools) | Orchestrator LLM | Subagent returns a summary to the orchestrator, which decides what comes next | [OpenAI agents-as-tools](https://openai.github.io/openai-agents-python/multi_agent/), [OpenCode subagents](https://opencode.ai/docs/agents/), Claude Code subagents, [Anthropic research system](https://www.anthropic.com/research/multi-agent-research-system) |
| Handoff (swarm) | The agent itself | Control passes **directly** to the next agent, never returns | [OpenAI handoffs](https://openai.github.io/openai-agents-python/handoffs/) (`transfer_to_*`), [LlamaIndex `can_handoff_to`](https://developers.llamaindex.ai/python/framework/understanding/agent/multi_agent/), LangGraph `Command(goto=...)`, MAF Handoff |
| Pipeline / graph in code | Code, no LLM deciding | The script receives the result and calls the next step | [Sandcastle `run.ts`](https://github.com/mattpocock/sandcastle/blob/main/.sandcastle/run.ts), [Google ADK Sequential/Loop](https://adk.dev/agents/workflow-agents/loop-agents/), CrewAI Flows, Ralph |
| Peers / shared state (blackboard) | Each agent, reading a common board | Direct messages, or artifacts in a shared place (task queue, issues, files, git) | [Claude Code agent teams](https://code.claude.com/docs/en/agent-teams) (mailbox and shared task list), Gas Town/Beads, Sandcastle agents reading GitHub Issues |

In Sandcastle the implementer does not call the reviewer and no orchestrator LLM decides it: `run.ts` does. The Planner is an LLM, but it only produces a plan as JSON; code executes it.

## In the coding tools

- **OpenCode V2**: a subagent runs in a child session and reports to the parent when idle. It can launch further subagents only if its own `subagent` permission allows (the built-in `general` cannot). There is no lateral handoff between subagents.
- **Claude Code**: subagents return to the parent, one level deep. Lateral communication exists only in the experimental agent teams.

So in coding tools the default is always back to the orchestrator. Direct handoff appears mostly in product SDKs (for example customer-support flows).

## Trade-offs

Back to the orchestrator:
- Central verification point. The [260-configuration study](https://arxiv.org/abs/2512.08296) found architectures without centralized verification propagate more errors.
- Easier debugging: one timeline.
- Everything passes through the orchestrator's context: token cost and a "telephone game" where each summary loses information.
- The orchestrator becomes a latency bottleneck.

Direct handoff:
- Cheaper and faster; the next agent receives full context.
- Nobody verifies between steps; an error in step 1 reaches the end.
- Hard to tell who failed (the failure-attribution problem measured by [Who&When](https://arxiv.org/abs/2505.00212)).

Middle ground used most by practitioners: results go back to the orchestrator **by reference, not by content**. The subagent writes the artifact (file, branch, issue, commit) and returns "done, it's at X" plus a short summary; the next step reads the artifact directly. Central control without routing all the data through the orchestrator. Anthropic's research system and Sandcastle (branches and git) both work this way.

## Rules of thumb

- **Flow known in advance** (implement, test, review, merge): chain steps in **code**. Deterministic, cheap, and test gates fit between steps.
- **Decomposition depends on the problem** (research, investigation): an **orchestrator LLM** with subagents returning summaries and references.
- **Conversational routing** (triage then a specialist): **handoff**.
- Avoid free lateral communication between agents that **write** code; that is where most multi-agent systems fail.
