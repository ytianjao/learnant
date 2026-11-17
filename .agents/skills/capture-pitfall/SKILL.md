---
name: capture-pitfall
description: Captures conceptual blind spots or calculation errors exposed during Socratic blind testing, atomically updates .state/mastery_ledger.json via a black-box Python script, generates a 4-section pitfall report in docs/pitfalls/, and solidifies recurring mistakes via /learn.
---

# Pitfall Capture & Prevention Rule Solidification (`/capture-pitfall`)

Use this skill immediately whenever a candidate scores `< 85` or violates a mathematical/architectural invariant during `/socratic-grill` or `@adversarial-interviewer` probing.

## Step 1: Invoke the Black-Box Pitfall Recorder Script
Do not manually hand-edit the pitfall arrays in `.state/mastery_ledger.json`. Run the deterministic helper script `.agents/skills/capture-pitfall/scripts/record_pitfall.py` (check `--help` if needed):

```bash
python3 .agents/skills/capture-pitfall/scripts/record_pitfall.py \
  --module-id "<MODULE_ID>" \
  --score <NUMERIC_SCORE_0_TO_84> \
  --title "<Short Title of Conceptual Blind Spot>" \
  --question "<Exact Socratic Probe That Triggered the Mistake>" \
  --blind-spot "<Analysis of the Candidate's Flawed Assumption>" \
  --invariant "<Core Architectural or Mathematical Invariant Violated>" \
  --correction "<Step-by-Step First-Principles Derivation & Correct Architecture>" \
  --prevention-rule "<Actionable Rule to Re-Probe in Future Sessions>"
```

*(Note: On Windows environments where `python3` is aliased as `python`, you may invoke `python .agents/skills/capture-pitfall/scripts/record_pitfall.py ...`.)*

## Step 2: Verify Output & Explain Surgical Remediation
1. Confirm that the script exited with `0`, updated `.state/mastery_ledger.json` to `"state": "PITFALL_LOGGED"`, incremented `"mistake_count"`, and wrote the Markdown file under `docs/pitfalls/`.
2. Present the exact mathematical and architectural correction to the candidate.

## Step 3: Solidify Recurring Mistakes via `/learn`
If `"mistake_count"` for this module reaches 2 or more, instruct the user (or trigger `/learn`) to persist the `--prevention-rule` into `.agents/rules/active-blindspots.md` with `trigger: always_on` and an explicit expiry condition (e.g., *"Expires once module reaches MASTERED with score >= 95"*), preventing harness rot while preventing repeat failures.
