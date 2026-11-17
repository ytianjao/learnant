---
trigger: model_decision
description: Load this rule when teaching, generating dossiers, or conducting Socratic blind tests on Agent Harness Engineering, Context Compaction, Prefix Cache Ordering, MCP/A2A Protocols, Training vs. Production Harnesses, and Evaluation Engineering (H-01 and H-02).
---

# Agent Harness Engineering, Protocols & Evaluation Science (`harness-engineering-and-protocols.md`)

## 1. Inner vs. Outer Harness & The "90-Day Artifact" Law
- **Agent Equation**: $\text{Agent} = \text{Model (CPU)} + \text{Context Window (RAM)} + \text{Harness (OS)}$.
- **Inner Harness vs. Outer Harness**:
  - **Inner Harness**: Native execution environments shipped by frontier labs (`Claude Agent SDK`, `Codex App Server`, `Google Antigravity`) used directly inside the post-training RL rollout loop.
  - **Outer Harness ("90-Day Artifacts")**: Application-layer scaffolding built to patch current model weaknesses (e.g., complex JSON syntax repairers, rigid step-by-step prompt templates, hardcoded Planner-Executor state machines, or early context-anxiety reset hacks). When next-generation post-training internalizes these behaviors into model weights, heavy Outer Harnesses become **dead weight** ("Harness Tax", inflating token cost up to $5\times$ for $< 1.1\%$ accuracy gain).
- **Durable Engineering Moats (Non-Internalizable by Weights)**:
  1. **Deterministic External Control Plane** (`Observability, Verification, Governance` + sandbox isolation; `SandboxEscapeBench` shows `15%–35%` container escape rates on frontier models, and human operators blindly approve `"Ask"` prompts `93%` of the time).
  2. **Environment Legibility & "Sensors over Guides"** (unidirectional dependency invariants `Types -> Config -> Repo -> Service -> Runtime -> UI`, deterministic linters that stay silent on success and emit surgical repair instructions on failure).
  3. **Cross-Session Persistent State Stores** (Initializer + Coding Agent split, `mastery_ledger.json` / `feature_list.json` in JSON to prevent Markdown overwrite corruption, `session_progress.txt`, Git commit boundaries).
  4. **GPU Serving Physics & Cache Economics**.

---

## 2. Formal Taxonomy ($H = (E, T, C, S, L, V)$ & ETCLOVG) and 10 Runtime Iron Laws
1. **Harness Executes Actions, Never the Model**: The model only emits typed tool call proposals; the Harness validates, authorizes, and executes them.
2. **Failures Are First-Class Observations**: Permission denials, timeouts, schema errors, and user interrupts MUST be returned to the model as structured observations.
3. **Draft vs. Commit Separation**: High-risk side effects must stage a `Draft` and require out-of-prompt verification/approval before `Commit`.
4. **Convert Recurring Prompt Failures into Deterministic Gates**: If a model violates a rule twice, encode it as a `PreToolUse` hook, JSON Schema validator, or Linter—never add more capitalization to the system prompt.
5. **Sensors Over Guides**: Replace bloated pre-hoc instruction manuals with post-hoc deterministic sensors (`Linter`, `Typecheck`, `Schema Guard`).
6. **Bounded Handoff Depth ($\le 1$ Level / $< 4$ Handoffs)**: Empirical audits (Marmelab 2026, NLAH, Azure Ops 50-agent study) prove that task chains exceeding 4 agent handoffs almost always fail, and adding a generic Reviewer agent can degrade accuracy by `8%` unless grounded in an independent verification tool.
7. **Minimal Narrow Tooling (ACI)**: Removing `80%` of redundant/broad tools and enforcing absolute paths + narrow domain schemas outperforms upgrading the base model.
8. **Head/Tail Offloading for Bulky Tool Outputs**: Never dump multi-megabyte logs into RAM (Context). Retain only head/tail tokens inline and offload the full payload to scratch files on disk.
9. **14-Field Structured Compaction Handover**: Lossy chat summarization causes Cross-Session Amnesia. Compaction must serialize a 14-field state object (active goal, completed verified steps, current file diffs, open blockers, approval state, and explicit `"do-not-repeat"` failed approaches).
10. **Strict Prefix Cache Ordering Invariant** (see Section 3).

---

## 3. The 7-Layer Stable Prefix Ordering Invariant (Prefix Cache Economics)
To reduce sampling complexity from quadratic $O(S^2)$ to linear $O(S)$ and achieve `50%–99%` RadixAttention/Prefix Cache hit rates across agent turns, context assembly MUST strictly follow this 7-layer order from static to dynamic:
1. **Layer 1**: Deterministically sorted Tool & Schema definitions (alphabetical/canonical key order; *Case Study*: early OpenAI Codex suffered `0%` prefix cache hits because MCP tool lists were serialized in non-deterministic order across turns).
2. **Layer 2**: Static System & Developer Instructions.
3. **Layer 3**: Stable Workspace Map (`AGENTS.md`) & Always-On Rules (`pedagogy-invariants.md`).
4. **Layer 4**: Reusable Reference Context / Dossiers.
5. **Layer 5**: Append-Only Conversation & Tool Trajectory (never mutate or reorder earlier turns; never inject per-turn timestamps or random trace IDs inside Layers 1–5).
6. **Layer 6**: Dynamic Runtime Telemetry (`PreInvocation` transient state/warnings).
7. **Layer 7**: Current User Message Suffix.

---

## 4. MCP vs. A2A Protocol Internals & 6-Layer Security Guardrails
- **Model Context Protocol (MCP)**:
  - **Transport & Framing**: JSON-RPC 2.0 over `stdio` (local subprocess, `2–15 ms` latency) or `Streamable HTTP / SSE` (remote).
  - **Five Primitives**: Server-exposed `Tools` (model-controlled), `Resources` (app-controlled data), `Prompts` (user-controlled templates); Client-exposed `Sampling` (server requests LLM completion) and `Elicitation` (server requests user input).
  - **OAuth 2.1 Dual-Role Security Vulnerability**: Remote MCP servers acting simultaneously as an OAuth Resource Server (for the client) and an OAuth Client (to downstream APIs) risk token passthrough / confused-deputy attacks unless audience (`aud`) binding and token exchange (`RFC 8693`) are strictly enforced.
- **Agent-to-Agent (A2A) vs. MCP**:
  - MCP connects an Agent to **deterministic Tools/Resources** (`2–15 ms`, rigid JSON schema); A2A connects autonomous **Peer Agents** across organizational boundaries (`50–200 ms`, asynchronous task lifecycle, capability cards, opaque internal state).
- **6-Layer Defense-in-Depth Guardrails against 12 Agent Threat Classes**:
  1. **Input Guardrail** (prompt injection / jailbreak sieve).
  2. **Context Guardrail** (untrusted RAG/web data tagging `<untrusted_page_content>` + automatic secret/credential scrubbing).
  3. **Schema Guardrail** (strict type/range/path-traversal validation).
  4. **Tool Guardrail** (`PreToolUse` / `PostToolUse` deterministic command & file-path gates).
  5. **Permission Guardrail** (`Deny > Ask > Allow` policy matrix + sandbox isolation).
  6. **Output Guardrail** (streaming PII/safety redaction before user emission).

---

## 5. Training Harness vs. Production Harness & Evaluation Engineering (`V`-Layer)
- **Symmetry Failure Modes**:
  - **Training Harness (Exploration Surface)**: Maximizes trajectory diversity, wide action space, cheap state fork/snapshot rollouts, treats errors as gradient signals.
  - **Production Harness (Constraint Surface)**: Minimizes risk, deny-by-default allowlists, circuit breakers.
  - **Over-Shackling in Training**: Copying production safety retries and narrow allowlists into RL post-training prevents the model from experiencing errors and learning intrinsic self-correction ("Inside-Out Alignment").
  - **HUC vs. HBC Decoupling (Lin et al., KDD 2026)**: A model's *Harness Benefit Capability* (performing well inside a fixed harness) is decoupled from its *Harness Update Capability* (adapting when tools/harnesses change at test time, i.e., `1PH` to `3PH` OOD shift).
- **Evaluation Engineering (`V`-Layer) Realities**:
  - **OSWorld False-Negative Rate**: `28%` of valid agent solutions are marked wrong by brittle outcome scripts.
  - **METR Benchmark-Merge Gap**: Automated benchmark pass rates exceed human-accepted PR merge rates by **24.2 percentage points** (widening by `9.6 pp/year`) due to architectural invariant violations, testgaming, and maintainability debt.
  - **Harness² (`arXiv:2610.14224`) & Meta-Harness**: Recursive automated harness optimization without ground-truth labels, trading extra rollout compute against task-overfitting risks.
