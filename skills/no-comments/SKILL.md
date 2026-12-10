---
name: no-comments
description: Strip unnecessary code comments before review. Spawns the comment-sicko subagent, fixes accepted findings at the root cause, and offers to encode claimed constraints as types, tests or lints.
disable-model-invocation: true
---

# No comments

Spawn `comment-sicko`. Act on accepted findings. Defer to its fresh perspective, but audit it.

Adapted from `no-comments` in [cursor/plugins](https://github.com/cursor/plugins/blob/main/pstack/skills/no-comments/SKILL.md) (MIT). The pstack-only pieces (poteto-mode, `/architect`, `/why`, the principle skills) are replaced by plain steps.

## Scope

Use the caller's files or diff. Otherwise use the current diff against the base branch, default `main`, including the working tree.

## Steps

1. Spawn the `comment-sicko` subagent with the scope. Subagents run in the background: wait for its report.
2. Inspect its report and diff. Reject application-code edits, scope escapes, deletions that hit a keep-list exception, misstated `MUST KILL` reasons, and flags that treat intentional kept code as guilty.
   - Reshape flags on surprises in our own code stay actionable. Do not restore those comments. A keep survives only with proof it is about something we cannot change.
   - Audit missed scoped lint and TypeScript suppressions. Correctness or safety suppressions stay actionable `MUST KILL`s.
   - Restore a deletion only with an exact exception and scoped proof.
   - Before accepting thin `IMPORTANT` or `do not remove` kills or keeps, trace the symbol and read its history (`git log -S`, `git blame`, the linked commit, PR or issue). If a kill is ambiguous, do not restore. If a keep is refuted or still ambiguous, delete it.
   - Revert and rerun one rejected report with the failure named. If the second report is also rejected, report it open and stop: `/no-comments` fails.
3. Fix trivial accepted flags directly: delete a dead path, drop a parameter, use the real API. If a fix needs a new shape (a rename, an extracted function, a type), sketch the smallest design for the whole accepted set first, and stop at the sketch. Step 4 implements.
4. Implement the smallest root-cause fix in scope. Remove every named workaround. If the root cause is out of scope, land the smallest in-scope fix and report the rest open. Never bolt on symptom guards, and never widen the scope to fix instances outside it.
5. Constraint comments say `do not remove`, `do not change wording`, or `talk to X before changing`. Leave keeps about things we cannot change. Offer the cheapest in-scope type, runtime check, test, or CI lint that enforces the constraint. Wait for the user's approval. Unattended runs need the caller's pre-approval. If approved, encode then delete. Otherwise delete, report the constraint open, and sketch the out-of-scope work.
6. Report: deletion count, restored comments, reruns, the sketch, fixes, encoding offers, encodings, unenforced constraints, and other open work.
