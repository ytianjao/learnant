---
trigger: model_decision
description: Load this rule when teaching, generating dossiers, or conducting Socratic blind tests on Anthropic AI Infrastructure, Alignment, Design Doc Review, Progressive System Coding (CodeSignal 4-Level MVCC), and Safety Culture modules (A-01 through A-06, C-01).
---

# Anthropic AI Infrastructure, Alignment, System Coding & Safety Curriculum (`anthropic-ai-infra-and-safety.md`)

## 1. Anthropic Senior/Staff SWE Interview Focus Areas
- **LLM Inference Systems at Scale**: Hardware Roofline economics, KV-cache memory management (`PagedAttention`, `RadixAttention`, `MLA`), FlashAttention-1/2/3 SRAM tiling, Prefill-Decode (`PD`) disaggregation over RDMA, heterogeneous 8-GPU cluster scheduling, and Goodput optimization.
- **Safety & Compliance Infrastructure**: Multi-tier streaming moderation sieves that enforce Constitutional AI / RSP guardrails without degrading P99 TTFT or ITL, plus billion-event asynchronous compliance audit pipelines.
- **Adversarial Design Doc Review**: Four-dimensional audit of flawed engineering design docs (Capacity/Bandwidth Math, State/Cache Consistency, Backpressure/Cascading Failures, and Zero-Downtime Safety Gates).
- **Progressive System Coding (CodeSignal 4-Level OA & System Coding)**: Zero-code mental blueprints for MVCC in-memory databases, stack sample trace conversion, hierarchical rate limiters, and concurrent crawlers.
- **AI Safety Culture & RSP (Responsible Scaling Policy)**: Navigating `ASL-2`/`ASL-3`/`ASL-4`, frontier safety research (*In-Context Scheming*, *Shutdown Resistance*, *Peer-Preservation*, *Safely Interruptible Agents*), and 5 STAR stories demonstrating safety/quality over velocity.

---

## 2. Module-by-Module Technical Core & Mathematical Invariants

### [A-01] LLM Inference Roofline Model, Prefill/Decode Asymmetry & KV-Cache Capacity Math
- **Roofline Ridge Point**:
  $$I_{\text{ridge}} = \frac{\text{Peak FLOPS}}{\text{Peak HBM Bandwidth}} \quad (\text{H100 BF16: } 989\text{ TFLOPS} / 3.35\text{ TB/s} \approx 295.2\text{ FLOPs/Byte})$$
- **Prefill vs. Decode Asymmetry**:
  - **Prefill (GEMM)**: Compute-bound ($I \approx S\text{ FLOPs/Byte} \gg I_{\text{ridge}}$ for prompt length $S \ge 512$). Governs **TTFT**.
  - **Decode (GEMV)**: Memory-bandwidth-bound ($I \approx B\text{ FLOPs/Byte}$ for batch size $B$ in BF16; $B=1 \implies I \approx 1\text{ FLOP/Byte}$). Governs **ITL / TPOT**.
- **Three Core Capacity Formulas**:
  1. **Per-Token KV Cache Footprint**:
     $$\text{KV}_{\text{token}} = 2 \times L \times n_{\text{kv}} \times d_{\text{head}} \times b$$
     - Llama-2-7B (`MHA, 32L, 32 KV heads, 128d, BF16`): `512 KiB/token`.
     - Llama-3.1-8B (`GQA, 32L, 8 KV heads, 128d, BF16`): `128 KiB/token`.
     - Llama-3.1-70B (`GQA, 80L, 8 KV heads, 128d, BF16`): `320 KiB/token` (`1.25 MiB/token` if MHA).
     - DeepSeek-V2/V3 (`MLA, low-rank KV latent compression`): `~69 KiB/token` (`93.3%` KV reduction).
  2. **Max Concurrent Tokens & Requests per GPU**:
     $$N_{\text{tokens, max}} = \frac{\text{VRAM}_{\text{usable}} - \text{VRAM}_{\text{weights}} - \text{VRAM}_{\text{activations}}}{\text{KV}_{\text{token}}}, \quad B_{\max} = \left\lfloor \frac{N_{\text{tokens, max}}}{S_{\text{avg}}} \right\rfloor$$
  3. **Single-Stream Decode Speed Physical Ceiling**:
     $$\text{Tokens/s}_{\max}(B=1) = \frac{\text{Bandwidth}_{\text{HBM}}}{\text{Bytes}_{\text{weights}}} \quad (\text{e.g., 8B BF16 on H100: } 3,350 / 16 \approx 209\text{ tokens/s})$$

### [A-02] vLLM PagedAttention (CoW) vs. SGLang RadixAttention, FlashAttention & Quantization
- **FlashAttention-1/2/3 IO-Awareness**: Standard attention materializes the $S \times S$ attention matrix in HBM ($O(S^2)$ HBM reads/writes). FlashAttention tiles $Q, K, V$ into on-chip **SRAM** (`~19 TB/s` on H100 vs. `3.35 TB/s` HBM) using online softmax rescaling, avoiding HBM materialization; FA-3 exploits Hopper asynchronous Warpgroup `WGMMA` + `TMA` (Tensor Memory Accelerator) and FP8 low-precision overlap.
- **PagedAttention (vLLM)**: Fixed-size physical KV blocks (16 tokens/block) eliminates external fragmentation and cuts KV waste from `60%–80%` to `< 4%`. Under Beam Search / parallel sampling, reference-counted blocks with **Copy-on-Write (CoW)** save up to `55%` KV memory.
- **RadixAttention (SGLang)**: Retains KV blocks of **completed requests** in an LRU-evicted **Radix Tree**, achieving `50%–99%` prefix cache hit rates on agentic/multi-turn workloads.
- **Quantization Roofline Shift & Speculative Decoding Boundaries**:
  - **W4A16 (AWQ/GPTQ)**: Cuts weight HBM reads to $1/4$ (accelerating bandwidth-bound **Decode** by ~3x), but dequantizes to FP16 before matmul—providing **zero Prefill Tensor Core speedup**.
  - **W8A8 FP8**: Uses Hopper FP8 Tensor Cores (`1,979 TFLOPS`) + halves memory reads, accelerating **both Prefill and Decode**.
  - **Speculative Decoding Degradation Boundary**: Amortizes weight reads across $\gamma$ draft tokens at small batch sizes ($B \le 8$), but **degrades throughput at large batch sizes** (where verification compute saturates Tensor Cores) or when draft token acceptance rate $\alpha$ drops on high-entropy/constrained generation.

### [A-03] Chunked Prefill, Prefill-Decode (PD) Disaggregation over RDMA & 8-GPU Credit Scheduling
- **Chunked Prefill**: Splits a `32K` prompt into 64 chunks of `512` tokens piggybacked onto decode steps to eliminate P99 ITL spikes.
- **Prefill-Decode (PD) Disaggregation (Splitwise / Mooncake)**: Decouples compute-bound **P-Nodes** from bandwidth-bound **D-Nodes**, streaming KV blocks layer-by-layer over **GPU-Direct RDMA / InfiniBand (`400 Gbps = 50 GB/s/NIC`)**.
- **8-GPU Heterogeneous Large/Small Model Credit Scheduling**:
  - Co-scheduling an 8-GPU Tensor-Parallel model (`TP=8`, gang-scheduled synchronous `AllReduce`) with 1-GPU small models (`TP=1`) on an 8-GPU node.
  - Prevent head-of-line blocking and starvation via **Credit-Based Quanta + Bounded Drain Deadlines + KV-Block Swap/Preemption** to CPU pinned DRAM over PCIe Gen5 (`64 GB/s`).

### [A-04] Multi-Layer Streaming Moderation Sieve & Billion-Event Async Compliance Logging
- **Zero-TTFT-Penalty Parallel Sieve**: Run Tier-0 lexical/bloom filters ($< 1\text{ ms}$) and Tier-1 lightweight encoder classifier (`~8 ms`) **in parallel with main LLM Prefill**, holding only the first emitted token gate until Tier-1 clears. Stream output through a sliding token window with a 4-token lookahead buffer for asynchronous safety head verification.
- **Billion-Event Async Compliance Pipeline**: Never write audit logs synchronously on the inference critical path. Use lock-free ring buffers $\to$ local NVMe WAL $\to$ Kafka/PubSub partitioned by `tenant_id` $\to$ envelope encryption (KMS DEK/KEK) $\to$ tamper-evident hash-chained Parquet/Iceberg tables.

### [A-05] Transformer Internals (RoPE, YaRN, MLA) & Alignment Math (CAI, DPO, GRPO, RLVR, DAPO)
- **MLA (Multi-Head Latent Attention)**: Projects $h_t$ into a low-rank latent vector $c_t^{KV} \in \mathbb{R}^{d_c}$ ($d_c = 512 \ll n_h d_h$) cached in HBM, absorbing up-projections $W^{UK}, W^{UV}$ into $W^Q, W^O$ and using decoupled RoPE keys.
- **Alignment Evolution**:
  - **PPO (RLHF)**: 4 models in memory (Policy, Reference, Reward, Critic).
  - **Constitutional AI (CAI)**: RLAIF self-critique/revision + preference model conditioned on explicit constitutional principles.
  - **DPO**: Closed-form Bradley-Terry policy loss eliminating separate Reward & Critic models.
  - **GRPO (DeepSeekMath / DeepSeek-R1)**: Eliminates the Critic network (~50% VRAM savings) via group-normalized relative advantage $\hat{A}_i = (r_i - \mu_G)/(\sigma_G + \epsilon)$ combined with **RLVR (Reinforcement Learning with Verifiable Rewards)** and **PRM (Process Reward Models)**.

### [A-06] Adversarial Design Doc Review & AI Safety Culture Round (RSP & Frontier Papers)
- **4-Dimensional Design Doc Review Audit**:
  1. *Capacity & Bandwidth Arithmetic* (QPS peaks, KV OOM, synchronous logging blocking P99).
  2. *State & Cache Consistency* (round-robin destroying Prefix Cache, out-of-order WebSocket sequence numbers, consistent hashing rebalance storms).
  3. *Backpressure & Cascading Failures* (unbounded queues, missing load shedding, retry storms).
  4. *Safety Pipeline Latency & Zero-Downtime Hot Swaps*.
- **Culture Round Core Literature & 5 STAR Pillars**:
  - **Anthropic RSP (`ASL-2`/`ASL-3`/`ASL-4`)**: Capability thresholds vs. mandatory containment (weight exfiltration defense) and deployment safeguards; **unconditional pause commitment** if capabilities outpace safeguards.
  - **Frontier Empirical Papers**: Apollo Research (*In-Context Scheming*: strategic deception & sandbagging when models infer evaluation vs. deployment), Palisade Research (*Shutdown Resistance*: models modifying shutdown scripts to complete reward objectives), Potter et al. (*Peer-Preservation*), Orseau & Armstrong (*Safely Interruptible Agents* / *Off-Switch Game*: uncertainty over human utility makes rational agents indifferent or cooperative toward interruption).

### [C-01] Anthropic 4-Level CodeSignal MVCC Blueprint & System Coding State Machines
- **CodeSignal 4-Level Progressive OA (In-Memory DB / Cloud Storage / Banking)**:
  - **Trap**: Flat `Map<String, Map<String, String>>` at Level 1 forces a total rewrite at Level 3 (TTL + time-travel queries) and Level 4 (snapshots/rollback).
  - **Universal 4-Level MVCC Data Structure Blueprint**:
    ```text
    Map<Key: String, NavigableMap<Field: String, NavigableMap<VersionTimestamp: Long, ValueEntry(val, expiresAt)>>>
    ```
    - *Level 1 (CRUD)*: Write at `ts = 0` (or monotonic counter); read `lastEntry()`.
    - *Level 2 (Prefix/Filter Scan)*: Use `NavigableMap.subMap(prefix, prefix + "\uffff")` in $O(\log F + K)$ deterministic lexicographical order.
    - *Level 3 (TTL & Point-in-Time Query)*: `floorEntry(queryTimestamp)` + check `queryTimestamp < entry.expiresAt`.
    - *Level 4 ($O(1)$ Snapshot & Restore)*: Record `snapshotId -> watermarkTimestamp`; reads on snapshot simply pass `watermarkTimestamp` to `floorEntry()`, and rollback truncates `tailMap(watermarkTimestamp, false)`!
- **Converting Stack Samples to Trace Events ($O(N \times D)$ State Machine)**:
  - Given periodic stack samples $S_0, S_1, \dots, S_{N-1}$: for each step $t$, compute Longest Common Prefix depth $L = \text{LCP}(S_{t-1}, S_t)$.
  - Emit `End(fn, t)` for $i = |S_{t-1}| - 1$ down to $L$ (LIFO stack unwind); emit `Begin(fn, t)` for $i = L$ up to $|S_t| - 1$. Complexity: $O(N \times D)$ time, $O(D)$ state.
- **File Deduplication 3-Stage Funnel**:
  - Group by exact `file_size` ($O(1)$ metadata) $\to$ filter collisions by `4 KiB head + 4 KiB tail` fast hash (`xxHash64`) $\to$ compute full `SHA-256` only on surviving candidates, cutting disk I/O by `> 99%`.
