---
name: context-quality-guard
description: Keep a session inside the range where long-context quality holds up. Use at session start and before large reads or long tool outputs, to check context size against quality limits (128K-200K for reasoning/agentic work, 256K soft ceiling, 512K hard ceiling) and delegate, compact or restart if over.
---

Quality degrades as context grows, well before the window is full. These are conservative defaults, not measured thresholds. Run alongside `context-tier-guard`; the lower limit wins.

## Limits

- Reasoning, coding, agentic work: stay under 128K-200K.
- General work: 256K soft ceiling.
- Retrieval-style work only: 512K hard ceiling, never above.
- Use the low end for noisy sessions (lots of tool output) and older model generations.

## Procedure

1. Measure context: client token count if shown, else ~4 chars per token. State the figure and whether it is exact or estimated.
2. Before a large read, add its expected size. If the total would pass the limit, avoid loading it in full.
3. Over the limit: finish the current step, don't start new large work, and act:
   - Delegate bulk search or reads to a subagent (fresh context, returns a summary; give it full instructions).
   - Otherwise ask the user to run `/compact`, or offer the `handoff` skill for a fresh session. The agent can't compact itself.
   - Before asking, note the goal, decisions, changed files and next steps.
4. At the 512K ceiling, stop and don't make further large calls.

Put key instructions at the start or end of the context, and prefer targeted reads over whole files.
