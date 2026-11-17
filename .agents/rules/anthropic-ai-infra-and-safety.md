---
trigger: model_decision
description: Load this rule when teaching, generating dossiers, or conducting Socratic blind tests on Anthropic AI Infrastructure, Alignment, Design Doc Review, and Safety Culture modules (A-01 through A-06).
---

# Anthropic AI Infrastructure, Alignment & Safety Curriculum (`anthropic-ai-infra-and-safety.md`)

## 1. Anthropic Senior/Staff SWE Interview Focus Areas
- **LLM Inference Systems at Scale**: Hardware Roofline economics, KV-cache memory management (`PagedAttention`, `RadixAttention`, `MLA`), Prefill-Decode (`PD`) disaggregation over RDMA, heterogeneous GPU cluster scheduling, and Goodput optimization.
- **Safety & Compliance Infrastructure**: Multi-tier streaming moderation sieves that enforce Constitutional AI / RSP guardrails without degrading P99 TTFT or ITL, plus billion-event asynchronous compliance audit pipelines.
- **Adversarial Design Doc Review**: Rapidly diagnosing architectural bottlenecks, race conditions, and capacity math errors in flawed engineering design docs.
- **AI Safety Culture & RSP (Responsible Scaling Policy)**: Navigating AI Safety Levels (`ASL-2`, `ASL-3`, `ASL-4`), capability evaluations, deployment vs. containment gates, and pragmatic safety-velocity trade-offs.

---

## 2. Module-by-Module Technical Core & Mathematical Invariants

### [A-01] LLM Inference Roofline Model, Prefill/Decode Asymmetry & KV-Cache Capacity Math
- **Roofline Ridge Point**:
  $$I_{\text{ridge}} = \frac{\text{Peak FLOPS}}{\text{Peak HBM Bandwidth}} \quad (\text{H100 BF16: } 989\text{ TFLOPS} / 3.35\text{ TB/s} \approx 295.2\text{ FLOPs/Byte})$$
- **Prefill vs. Decode Asymmetry**:
  - **Prefill (GEMM)**: Compute-bound ($I \gg I_{\text{ridge}}$ for prompt length $S \ge 512$). Governs **TTFT**.
  - **Decode (GEMV)**: Memory-bandwidth-bound ($I \approx B\text{ FLOPs/Byte}$ for batch size $B$ in BF16). Governs **ITL / TPOT**.
- **KV-Cache Footprint per Token**:
  $$\text{KV}_{\text{token}} = 2 \times L \times n_{\text{kv}} \times d_{\text{head}} \times b$$
  - Llama-3.1-8B (`32L, 8 KV heads, 128d, BF16`): `128 KiB/token`.
  - Llama-3.1-70B (`80L, 8 KV heads, 128d, BF16`): `320 KiB/token`.
- **Goodput vs. Raw Throughput**: Pushing batch size $B$ past the saturation knee increases raw tokens/s while violating per-user TPOT SLOs, collapsing **Goodput** (requests/s meeting both TTFT $\le T_1$ and TPOT $\le T_2$) to zero.

### [A-02] vLLM PagedAttention (CoW) vs. SGLang RadixAttention & Quantization (INT4 vs FP8 W8A8)
- **PagedAttention (vLLM)**: Partitions KV cache into fixed-size physical blocks (e.g., $B_{\text{block}} = 16$ tokens) mapped via per-sequence virtual-to-physical block tables. Eliminates external fragmentation and limits internal fragmentation to $< \frac{B_{\text{block}}-1}{S_{\text{avg}}}$ ($< 4\%$ of KV VRAM vs. $60\text{–}80\%$ waste in contiguous pre-allocation). Enables **Copy-on-Write (CoW)** at block granularity for parallel sampling and beam search.
- **RadixAttention (SGLang)**: Retains KV blocks of **completed requests** inside an LRU-evicted **Radix Tree** indexed by token sequences. Enables cross-request prefix reuse for multi-turn chat, few-shot prompts, and agentic tool loops.
- **Cache-Aware Routing**: Round-robin or least-connections routing scatters identical system prefixes across $N$ replicas, reducing prefix cache hit rate by $1/N$. Cache-aware routers maintain a distributed approximate prefix trie (or consistent prefix hash with load bounds) scoring replicas on $\alpha \cdot \text{PrefixMatchRatio} - \beta \cdot \text{QueueDepth}$.
- **Quantization Roofline Shift**:
  - **W4A16 (AWQ/GPTQ)**: Compresses weights $4\times$ (e.g., 70B from 140 GB to ~35 GB), accelerating memory-bound **Decode** by ~3–3.5x (after dequantization overhead), but **dequantizes to BF16 before GEMM**, so compute-bound **Prefill** sees no Tensor Core speedup and can regress due to dequantization kernels.
  - **W8A8 FP8 (H100 Hopper Tensor Cores)**: Halves weight + activation + KV memory traffic ($2\times$ bandwidth reduction) AND doubles Tensor Core throughput (`1,979 TFLOPS`), simultaneously accelerating both Prefill (TTFT) and Decode (ITL).

### [A-03] Chunked Prefill, Prefill-Decode (PD) Disaggregation over RDMA & 8-GPU Credit Scheduling
- **Chunked Prefill (Sarathi-Serve / vLLM)**: Splits a long prompt (e.g., `32K` tokens) into fixed chunks (e.g., `512` or `1024` tokens) piggybacked onto active decode batches. Prevents head-of-line decode stalls (ITL spikes), at the cost of repeatedly reading model weights across chunks and slightly increasing single-request TTFT.
- **Prefill-Decode (PD) Disaggregation (DistServe / Mooncake)**: Physically separates **P-Nodes** (optimized for TTFT compute, high TP, large chunked GEMMs) and **D-Nodes** (optimized for TPOT bandwidth, high batch size, EP/PP).
  - **KV Transfer Bandwidth Math**: Transferring an 8K prompt's KV cache for Llama-3-70B (`8,192 * 320 KiB = 2.5 GiB`) over a single `400 Gbps` (`50 GB/s`) RoCEv2/InfiniBand NIC takes $\approx 53.7\text{ ms}$; across 8x NICs (`400 GB/s` aggregate) via GPU-Direct RDMA layer-by-layer overlapped with prefill execution, net transfer overhead drops below `5 ms`.
- **8-GPU Heterogeneous Large/Small Model Credit Scheduling**:
  - **Problem**: A single 8-GPU node serves both an 8-GPU Tensor-Parallel Large Model (`TP=8`, requires all 8 GPUs simultaneously via synchronous `AllReduce`) and 1-GPU Small Models (`TP=1`). Naive FIFO causes either head-of-line blocking (7 GPUs sit idle waiting for 1 busy small-model GPU to drain before an 8-GPU job can start) or starvation.
  - **Solution**: **gang-scheduled time-sliced credit quanta** + **KV-block swap/preemption** (or reserving $K$ GPUs with bounded drain deadlines) so `TP=8` batches execute on deterministic barrier windows without starving low-latency `TP=1` requests.

### [A-04] Multi-Layer Streaming Moderation Sieve & Billion-Event Async Compliance Logging
- **Zero-TTFT/ITL-Penalty Streaming Sieve**:
  - **Input Gate**: Speculatively launch Tier-0 lexical/regex/bloom checks ($< 1\text{ ms}$) in parallel with **Tier-1 lightweight classifier** (`< 100M` param DeBERTa/tiny-encoder, `~8 ms`) AND the main LLM's **Prefill** in parallel. Only block first token emission if Tier-1 flags high risk before TTFT completes (zero added TTFT on safe requests).
  - **Output Streaming Gate**: Sliding token window buffer (`N = 16–32` tokens) evaluated asynchronously by a sidecar safety head / speculative token classifier; hold back a tiny lookahead buffer (`4–8` tokens) only when token-level risk score crosses threshold $\tau_1$, triggering hard stream abort + redacted fallback if $\tau_2$ is breached.
- **Billion-Event Async Compliance Pipeline**: Decouple serving workers from durable storage via lock-free local ring buffers + NVMe disk-spooled WAL $\to$ Kafka/PubSub partitioned by `org_id` $\to$ envelope encryption (KMS DEK/KEK per tenant) $\to$ columnar object storage (Parquet/Iceberg) with deterministic cryptographic hash-chaining for tamper-evident regulatory audit trails.

### [A-05] Transformer Internals (RoPE, YaRN, MLA) & Alignment Math (CAI, DPO, GRPO, RLVR)
- **Multi-Head Latent Attention (MLA)**: Standard MHA/GQA caches full $K, V \in \mathbb{R}^{n_{\text{kv}} d_h}$. MLA projects tokens into a compressed low-rank latent vector $c_t^{KV} = W^{DKV} h_t \in \mathbb{R}^{d_c}$ ($d_c \ll n_h d_h$, e.g., $d_c = 512$), caching only $c_t^{KV}$ (plus a small decoupled RoPE key $k_t^R$) and absorbing the up-projection matrices $W^{UK}, W^{UV}$ into $W^Q$ and $W^O$ during inference.
- **Alignment Optimization Equations**:
  - **RLHF (PPO)**: Requires 4 models in VRAM simultaneously (Policy $\pi_\theta$, Reference $\pi_{\text{ref}}$, Reward $r_\phi$, Critic/Value $V_\psi$), maximizing $\mathbb{E}[r_\phi(x,y)] - \beta \mathbb{D}_{\text{KL}}(\pi_\theta(y|x) \parallel \pi_{\text{ref}}(y|x))$.
  - **DPO (Direct Preference Optimization)**: Analytically substitutes the optimal policy into the Bradley-Terry preference model, eliminating the separate Reward and Critic models:
    $$\mathcal{L}_{\text{DPO}}(\theta) = -\mathbb{E}_{(x, y_w, y_l)}\left[\log \sigma\left(\beta \log \frac{\pi_\theta(y_w|x)}{\pi_{\text{ref}}(y_w|x)} - \beta \log \frac{\pi_\theta(y_l|x)}{\pi_{\text{ref}}(y_l|x)}\right)\right]$$
  - **GRPO (Group Relative Policy Optimization)**: Eliminates the Critic/Value model ($V_\psi$, saving ~50% memory vs. PPO) by sampling a group of $G$ outputs $\{o_1, \dots, o_G\}$ per prompt and normalizing rewards within the group:
    $$\hat{A}_i = \frac{r_i - \text{mean}(\{r_1, \dots, r_G\})}{\text{std}(\{r_1, \dots, r_G\}) + \epsilon}$$

### [A-06] Adversarial Design Doc Review Drill & Responsible Scaling Policy (ASL) Trade-offs
- **Design Doc Review Protocol**: Systematically audit (1) Back-of-the-envelope capacity math (network vs. HBM vs. disk IOPS), (2) Single points of failure & split-brain windows, (3) Tail-latency amplification under retry storms, and (4) Security/isolation boundaries.
- **Responsible Scaling Policy (RSP) & ASL Framework**:
  - **ASL-2**: Current standard models; standard security and deployment red-teaming.
  - **ASL-3**: Models capable of substantially assisting with CBRN/autonomous cyber threats; requires **ASL-3 Deployment Standard** (defense-in-depth multi-layer real-time classifiers, rapid jailbreak patch SLA) AND **ASL-3 Security Standard** (model weight exfiltration hardening against state-level actors, hardware-enforced egress controls, two-person authorization).
  - **Core Culture Principle**: If capability evaluations cross an ASL threshold before the corresponding containment and deployment safeguards are verified, **training or deployment pauses unconditionally until safeguards catch up**.
