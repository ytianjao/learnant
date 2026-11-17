---
trigger: glob
globs: ".state/*.json, docs/pitfalls/*.md"
description: Activated whenever reading or modifying the mastery state machine ledger or pitfall reports. Enforces JSON schema integrity, append-only audit trails, and strict verification gates.
---

# State Ledger & Pitfall Schema Guard (`ledger-schema-guard.md`)

## 1. `.state/mastery_ledger.json` Structural & Transition Invariants
Whenever modifying `.state/mastery_ledger.json`, you MUST preserve all 16 curriculum entries (`A-01`..`A-06`, `H-01`..`H-02`, `G-01`..`G-06`, and `C-01`..`C-02`) and enforce the following invariants:
1. **Valid States Only**: Each module's `state` MUST be one of `"UNSEEN"`, `"EXPLAINED"`, `"PROBING"`, `"PITFALL_LOGGED"`, or `"MASTERED"`.
2. **Hard `MASTERED` Precondition (Enforced by `PreToolUse` Hook)**:
   - A module CANNOT transition to `"MASTERED"` unless `quiz_score >= 85` (numeric integer `85..100`) AND `verification_evidence` is a non-empty string of at least `15` characters summarizing the exact mathematical derivation and failure-mode proof completed by the candidate.
3. **Monotonic Mistake Tracking**:
   - Never decrement `mistake_count` or remove entries from `pitfall_files`. Historical mistakes are immutable audit records used by `@adversarial-interviewer` and `@harness-gardener`.
4. **Spaced Repetition Scheduling (`next_review_due`)**:
   - On `PITFALL_LOGGED`: Set `next_review_due` to `TODAY + 1 day`.
   - On first `MASTERED` (`mistake_count == 0`): Set `next_review_due` to `TODAY + 7 days`.
   - On `MASTERED` after prior pitfalls (`mistake_count > 0`): Set `next_review_due` to `TODAY + 3 days`.

## 2. `docs/pitfalls/*.md` Mandatory 4-Section Schema
Every pitfall report in `docs/pitfalls/YYYY-MM-DD-<MODULE_ID>-<slug>.md` MUST be generated via `.agents/skills/capture-pitfall/scripts/record_pitfall.py` and contain:
1. `## 1. Trigger Question & Candidate Blind Spot` (`Socratic Probe` and `Candidate Flawed Reasoning`)
2. `## 2. Broken Architectural Invariant`
3. `## 3. First-Principles Mathematical / System Correction`
4. `## 4. Prevention Rule for Future Sessions` (including explicit expiry condition: `Expires upon achieving MASTERED with score >= 95`).
