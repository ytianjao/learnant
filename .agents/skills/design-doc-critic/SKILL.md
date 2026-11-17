---
name: design-doc-critic
description: Performs adversarial Anthropic Design Doc Review and Google L5 architecture critique using the 4-Dimensional Audit Matrix (Capacity/Bandwidth Math, State/Cache Consistency, Backpressure/Cascading Failures, and Safety/Zero-Downtime Gates).
---

# Adversarial Design Doc Review & Flaw Finder (`/design-doc-critic`)

Use this skill to generate flawed design docs for candidate blind testing OR to critique a system design proposal against Anthropic Senior/Staff and Google L5 Bar-Raiser standards.

## The 4-Dimensional Design Doc Audit Matrix

1. **Dimension 1 — Capacity & Bandwidth Arithmetic Audit**:
   - Check for KV-cache OOM under peak long-context concurrency.
   - Check for synchronous database/compliance logging on the critical inference path inflating P99 TTFT/ITL.
   - Check network egress vs. RDMA/NVLink bandwidth saturation during cross-node KV transfer or 100 PB migration.
2. **Dimension 2 — State & Cache Consistency Audit**:
   - Check if stateless Round-Robin load balancing is placed in front of prefix-cached LLM replicas (destroying RadixAttention hit rates by $1/N$).
   - Check for cache-aside write/invalidate race conditions without lease tokens (`McLease`) or monotonic versions.
   - Check for out-of-order streaming token delivery or split-brain zombie tasks lacking monotonic `fencing_token` checks.
3. **Dimension 3 — Backpressure & Cascading Failure Audit**:
   - Check for unbounded in-memory queues ahead of GPU pools pushing latency past the Goodput saturation knee.
   - Check for retry storms without exponential backoff + full jitter and circuit breakers.
   - Check for head-of-line blocking (e.g., 32K prefills starving decode batches without Chunked Prefill or PD Disaggregation; 8-GPU jobs starving behind 1-GPU jobs).
4. **Dimension 4 — Multi-Layer Safety & Zero-Downtime Rollout Audit**:
   - Verify that input/output safety classifiers execute in parallel with Prefill / via sliding lookahead windows rather than serial blocking gates.
   - Verify zero-downtime weight/index updates via double-buffering or drained canary shards.
