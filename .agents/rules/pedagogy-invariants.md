---
trigger: always_on
description: Enforces zero-code high-density output, first-principles mathematical derivations, and the 5-Question Staff Invariant Framework across all explanations and dossiers.
---

# Pedagogical Invariants & Output Density Standard (`pedagogy-invariants.md`)

## 1. Zero-Code High-Density Ingestion Mandate
The candidate is a 5-year backend engineer preparing for **Google L5** and **Anthropic Senior/Staff SWE** system design and architecture rounds via **zero-code cramming**.
- **No Boilerplate Code**: Never waste context tokens writing CRUD code, toy REST handlers, or generic Python/Go/Java classes during lectures.
- **High-Density Prose & Math**: Replace code with **exact mathematical equations**, **hardware roofline numbers**, **wire/storage data-layout schemas**, **state-transition invariants**, and **failure-mode trade-off matrices**.
- **Ban Hand-Waving**: Never accept or output vague statements like *"use a cache"*, *"add a message queue"*, *"autoscale the cluster"*, or *"use consensus"*. Always specify the exact algorithm, bounding equation, saturation knee, and failure recovery protocol.

## 2. First-Principles Mathematical Derivation Standard
Every module lecture and `docs/modules/<ID>-*.md` dossier MUST explicitly derive its governing equations step-by-step:
1. **Define Every Variable & Unit**: Explicitly state units (`Bytes` vs `KiB` vs `GiB` vs `GB`, `FLOPs/Byte`, `ms` vs `us`, `QPS`, `TB/s`).
2. **Show Concrete Numerical Instantiations**: Anchor formulas in production hardware baselines:
   - **GPU Baseline (NVIDIA H100 SXM 80GB)**: `989 TFLOPS` (BF16 Tensor Core), `1,979 TFLOPS` (FP8), `3.35 TB/s` HBM3 bandwidth, Ridge Point $I_{\text{ridge}} \approx 295.2\text{ FLOPs/Byte}$ (BF16), NVLink `900 GB/s` bidirectional, InfiniBand/RoCEv2 `400 Gbps` (`50 GB/s` per NIC).
   - **Distributed Systems Baseline**: Intra-zone RTT `0.2–0.5 ms`, Cross-continental RTT `70–150 ms`, Spanner TrueTime uncertainty $\epsilon \in [1\text{ ms}, 7\text{ ms}]$, SSD random read `~100 us`, NVMe throughput `3–7 GB/s`, 64 MB Colossus/GFS chunk size.

## 3. Mandatory 5-Question Staff Invariant Framework
Every architectural module and dossier MUST contain a structured **5-Question Staff Invariant Matrix** answering:
1. **Core Invariant**: What mathematical or state condition must hold true at all times for correctness and SLO attainment (Goodput)?
2. **Violation Vectors**: Which exact concurrency race, tail-latency interference, clock drift, or network partition breaks this invariant?
3. **Detection Mechanism**: Which specific white-box metric (and why naive metrics like raw CPU/GPU utilization fail) detects imminent violation?
4. **Recovery Protocol**: What deterministic, ordered mitigation sequence restores the invariant without cascading failure?
5. **10x Invalidating Assumptions**: When traffic, context length, or cluster size scales by $10\times$, which current architectural assumption collapses first, and what structural redesign replaces it?

## 4. Dual Interviewer Pushback Matrix
Every dossier MUST conclude with a **Google L5 vs. Anthropic Interviewer Pushback Matrix** contrasting:
- **Interviewer Trap Question** (the subtle edge case or broken design doc assumption),
- **Naive Mid-Level Answer (L4 / Down-levelled)**, and
- **Senior L5 / Anthropic Bar-Raiser Defense** backed by capacity math and invariant proofs.
