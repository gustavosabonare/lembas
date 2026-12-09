---
name: context-tier-guard
description: Keep a session below the model's long-context pricing tier. Use at the start of a session and before large reads or long tool outputs, to check whether the current context is within 10% of the model's price-tier threshold and, if so, compact before continuing.
---

Some models charge a higher rate for the WHOLE request once the prompt passes a context-size threshold. Cached tokens count toward it.

## Thresholds

Match on model ID prefix, ignoring date suffixes and `-healthcare`.

| Model family | Threshold | Compact at (90%) |
|---|---|---|
| claude-haiku-5-5 | 100,000 | 90,000 |
| gpt-6.x (astra, sol, terra, luna), gpt-5.6.x, gpt-5.5, gpt-5.5-pro, gpt-5.4, gpt-5.4-pro, gpt-daybreak-blue | 272,000 | 244,800 |
| Other Claude, older GPT (gpt-5 to 5.3, mini, nano, gpt-4.x, o3) | no tier | n/a |

If the model isn't listed or the table may be stale (built 2026-12-09), read `providers.<provider>.models.<id>.cost.tiers[].tier.size` (where `tier.type == "context"`) from `https://models.dev/api.json`. If there's no tier, do nothing.

## Procedure

1. Measure context: client token count if shown, else ~4 chars per token. State the figure and whether it is exact or estimated.
2. Before a large read, add its expected size. If the total would reach 90% of the threshold, compact first or avoid loading it in full.
3. At 90% or more: stop before any further large calls. Tell the user the current tokens, the threshold and the price jump, and ask them to run `/compact` (or offer the `handoff` skill). The agent can't compact itself. Wait until they have, or say to continue.
4. Before asking, note the goal, decisions, changed files and next steps.

Compacting breaks the prompt cache once, which is still cheaper than staying above the tier.
