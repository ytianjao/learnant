---
name: cram-module
description: High-density first-principles module teaching skill. Use when starting or reviewing a curriculum module (A-01..A-06, G-01..G-06) to generate its exhaustive mathematical dossier in docs/modules/, update .state/mastery_ledger.json to EXPLAINED, and prepare for Socratic blind testing.
---

# High-Density First-Principles Module Cramming (`/cram-module`)

Use this skill when the user invokes `/cram-module [MODULE_ID]` or when the Autonomous Session Protocol selects an `UNSEEN` (or remediation-needed) module from `.state/mastery_ledger.json`.

## Step 1: Load Context & Curriculum Rules
1. Read `.state/mastery_ledger.json` to identify the target module (`id`, `track`, `title`, `dossier_path`, and `pitfall_files`).
2. Read `.agents/rules/pedagogy-invariants.md` and the track-specific rule file:
   - For `A-01`..`A-06`: Read `.agents/rules/anthropic-ai-infra-and-safety.md`.
   - For `G-01`..`G-06`: Read `.agents/rules/google-l5-distributed-systems.md`.
3. Read `docs/modules/A-01-llm-inference-roofline-kv-cache.md` as the **Few-Shot Golden Density Baseline**.

## Step 2: Generate or Update the Module Dossier (`docs/modules/<ID>-*.md`)
Delegate dossier generation to `@professor-deriver` (or write directly if already operating inside `@professor-deriver`) at the module's `dossier_path`. The dossier MUST contain three mandatory sections:
1. **`### 1. First-Principles Mathematical & Capacity Derivation`**:
   - Step-by-step equations with explicit variable definitions, unit conversions, and concrete hardware instantiations (H100 80GB Roofline / Spanner TrueTime $\epsilon$ / Monarch leaf fanout / Colossus Reed-Solomon stripes).
2. **`### 2. The 5-Question Staff Invariant Matrix`**:
   - Markdown table covering: `1. Core Invariant`, `2. Violation Vectors`, `3. Detection Mechanism`, `4. Recovery Protocol`, and `5. 10x Invalidating Assumptions`.
3. **`### 3. Google L5 vs. Anthropic Interviewer Pushback Matrix`**:
   - Markdown table contrasting at least 2–3 high-frequency `Interviewer Trap Questions`, `Naive Mid-Level Answer (Fails / Down-levelled)`, and `Senior L5 / Anthropic Bar-Raiser Defense`.

## Step 3: Update State Machine & Handover Log
1. Update `.state/mastery_ledger.json`:
   - Set `"active_module_id"` to the target module ID.
   - Set the module's `"state"` to `"EXPLAINED"` and `"last_studied"` to today's ISO date (`YYYY-MM-DD`).
2. Append a timestamped entry to `.state/session_progress.txt`:
   - `[<ISO_TIMESTAMP>] CRAM_MODULE_EXPLAINED: Module <ID> (<Title>) dossier written to <dossier_path>. Ready for PROBING.`
3. Present a dense executive walkthrough of the derivation to the user, then immediately transition into `/socratic-grill` Round 1.
