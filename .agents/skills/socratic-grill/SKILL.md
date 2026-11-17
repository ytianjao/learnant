---
name: socratic-grill
description: Adversarial 3-round Socratic blind testing and Design Doc Review skill. Use when verifying candidate mastery on an EXPLAINED or PROBING module, or when combined with /grill-me for interactive architecture interrogation.
---

# Adversarial Socratic Blind Test & Design Doc Review (`/socratic-grill`)

Use this skill when a module in `.state/mastery_ledger.json` is in `EXPLAINED`, `PROBING`, or `PITFALL_LOGGED` state, or when the user invokes `/socratic-grill` (optionally paired with `/grill-me`).

## Rules of Engagement (Enforced by `PreInvocation` Hook)
- **Zero Formula Leakage**: While a module is in `PROBING`, NEVER reveal the governing formula, numerical result, or architectural fix in your prompt.
- **One Round at a Time**: Present exactly ONE adversarial scenario per turn and wait for the candidate's mathematical derivation and trade-off defense.
- **Target Historical Pitfalls**: First inspect `pitfall_files` for the active module in `.state/mastery_ledger.json` and read any existing reports in `docs/pitfalls/` to probe previously broken invariants.

## The 3-Round Verification Protocol

### Round 1: Back-of-the-Envelope Capacity & Bottleneck Math
Transition the module's `state` to `"PROBING"` in `.state/mastery_ledger.json`. Pose a concrete numerical sizing problem requiring first-principles calculation (e.g., exact KV-cache concurrency ceiling on 8x H100s with FP8 vs BF16, RDMA transfer latency for disaggregated prefill, Spanner $2\epsilon$ commit wait impact on lock-held throughput, or Monarch leaf memory sizing).

### Round 2: $10\times$ Load Spike & Fault-Injection Invariant Probe
Inject a realistic production failure or $10\times$ traffic/skew shock (e.g., a 64K-token prompt burst starving decode ITL, a Paxos leader network partition during prepared 2PC commits, or a hot-key cache stampede during regional failover). Demand:
1. Which exact white-box metric detects the failure first (and why naive metrics mislead), and
2. The exact ordered recovery protocol.

### Round 3: Anthropic Flawed Design Doc Review / Google L5 Bar-Raiser Trade-off
Present a short, realistic **Design Doc Snippet containing 2 subtle architectural bugs** (or an ASL safety/latency trade-off dilemma). Require the candidate to identify both flaws and defend a mathematically sound fix.

## Grading & State Transition Gate
After evaluating the candidate's response (or delegating evaluation to `@adversarial-interviewer`):
- **If Score $\ge 85/100$ Across All 3 Rounds**:
  1. Update `.state/mastery_ledger.json`: set `"state": "MASTERED"`, `"quiz_score": <score>`, `"verification_evidence": "<concise >=15 char summary of candidate's exact capacity math & invariant proofs>"`, and schedule `"next_review_due"`.
  2. Advance `"active_module_id"` to the next non-mastered module and log the transition in `.state/session_progress.txt`.
- **If Score $< 85/100$ or Any Core Invariant Is Violated**:
  - **DO NOT** mark `MASTERED` (the `PreToolUse` hook will hard-deny the edit).
  - Immediately invoke `/capture-pitfall` to record the mistake and re-derive the broken invariant.
