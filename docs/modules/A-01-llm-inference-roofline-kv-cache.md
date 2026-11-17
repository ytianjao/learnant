# [A-01] LLM Inference Roofline Model, Prefill/Decode Asymmetry & KV-Cache Capacity Math

## 1. First-Principles Mathematical & Capacity Derivation

### 1.1 Arithmetic Intensity & The Hardware Roofline Ridge Point

Define **Arithmetic Intensity ($I$)** as the ratio of useful floating-point operations performed to bytes moved from HBM (High Bandwidth Memory):

$$I = \frac{\text{FLOPs}}{\text{Bytes Moved from HBM}} \quad (\text{FLOPs/Byte})$$

For an **NVIDIA H100 SXM (80GB)** GPU operating in BF16:
- Peak BF16 Tensor Core Throughput: `989 TFLOPS`.
- Peak HBM Memory Bandwidth: `3.35 TB/s` (`3,350 GB/s`).
- **Hardware Ridge Point ($I_{\text{ridge}}$)**:

$$I_{\text{ridge}} = \frac{\text{Peak Compute}}{\text{Peak HBM Bandwidth}} = \frac{989 \times 10^{12}\text{ FLOPs/s}}{3.35 \times 10^{12}\text{ Bytes/s}} \approx 295.2\text{ FLOPs/Byte}$$

### 1.2 Prefill (Matrix-Matrix) vs. Autoregressive Decode (Matrix-Vector) Asymmetry

- **Phase 1: Prefill (Prompt Processing)**:
  - Processes all $S$ input prompt tokens simultaneously using large matrix-matrix multiplications (GEMM). A 2,000-token prompt reuses each weight read ~2,000 times (~3 orders of magnitude higher arithmetic intensity than single-token decode: $I_{\text{prefill}} \approx S\text{ FLOPs/Byte} \gg 295.2\text{ FLOPs/Byte}$).
  - **Bottleneck**: Strictly **Compute-Bound** (Tensor Cores saturated). Determines **TTFT (Time to First Token)**. Batching adds little benefit to prefill because a single request's matmuls already saturate compute.
- **Phase 2: Decode (Token Generation)**:
  - Generates one token per step autoregressively using matrix-vector operations (GEMV). Every decode step must re-read all $P$ model weights and past KV cache from HBM.
  - For Batch-1 ($B=1$) in BF16, arithmetic intensity is:
    $$I_{\text{decode}}(B=1) = \frac{2 \cdot P\text{ FLOPs}}{2 \cdot P\text{ Bytes}} = 1\text{ FLOP/Byte} \ll 295.2\text{ FLOPs/Byte}$$
  - **Bottleneck**: Strictly **Memory-Bandwidth-Bound**. Determines **ITL (Inter-Token Latency)** and **TPOT (Time Per Output Token)**.
  - **Single-Stream Decode Speed Ceiling**:
    $$\text{Tokens/s}_{\max}(B=1) = \frac{\text{Bandwidth}_{\text{HBM}}}{\text{Bytes}_{\text{weights}}}$$
    For an 8B model in BF16 (`16 GB` weights) on an H100:
    $$\text{Tokens/s}_{\max} = \frac{3,350\text{ GB/s}}{16\text{ GB}} \approx 209.4\text{ tokens/s} \implies \text{ITL}_{\min} \approx 4.78\text{ ms/token}$$
    *(optimistically, before KV reads and kernel overheads).*
  - **Why Batching Helps Decode Enormously**: Because a decode step's cost is dominated by streaming the weights, batching $B = 64$ requests shares a single weight read stream across 64 tokens ($I_{\text{decode}}(B) \approx B\text{ FLOPs/Byte}$), producing 64 tokens for roughly one token's weight memory traffic.

### 1.3 Exact KV-Cache Footprint & Concurrency Derivation

For each token in context, every Transformer layer ($L$) caches Key ($K$) and Value ($V$) vectors across $n_{\text{kv}}$ KV heads of dimension $d_{\text{head}}$ at precision $b$ bytes/element:

$$\text{KV}_{\text{token}} = 2 \times L \times n_{\text{kv}} \times d_{\text{head}} \times b \quad (\text{Bytes/token})$$

- **Llama-2-7B (MHA, $L=32$, $n_{\text{kv}}=32$, $d_{\text{head}}=128$, BF16 $b=2$)**:
  $$2 \times 32 \times 32 \times 128 \times 2 = 524,288\text{ Bytes} = 512\text{ KiB/token}$$
- **Llama-3.1-8B (GQA, $L=32$, $n_{\text{kv}}=8$, $d_{\text{head}}=128$, BF16 $b=2$)**:
  $$2 \times 32 \times 8 \times 128 \times 2 = 131,072\text{ Bytes} = 128\text{ KiB/token} = 0.125\text{ MiB/token}$$
- **Llama-3.1-70B (GQA, $L=80$, $n_{\text{kv}}=8$, $d_{\text{head}}=128$, BF16 $b=2$)**:
  $$2 \times 80 \times 8 \times 128 \times 2 = 327,680\text{ Bytes} = 320\text{ KiB/token} = 0.3125\text{ MiB/token}$$
- **DeepSeek-V3 671B (MLA — Multi-Head Latent Attention, $L=61$, $d_c=512$, $d_R=64$, BF16)**:
  Compresses KV state into a single latent vector per layer, requiring `~69 KiB/token` (DeepSeek-V2 MLA reduced KV cache by `93.3%` compared to standard MHA).

**Concurrency Limit Calculation (Llama-3.1-8B BF16 on 1x H100 80GB)**:
- $\text{VRAM}_{\text{total}} = 80\text{ GB}$.
- $\text{VRAM}_{\text{weights}} = 8 \times 10^9 \times 2\text{ Bytes} = 16\text{ GB}$.
- $\text{VRAM}_{\text{usable\_KV}} = 80\text{ GB} - 16\text{ GB (weights)} - 8\text{ GB (activations + CUDA graphs)} = 56\text{ GB}$.
- At an `8K` (`8,192` tokens) average context length ($8,192 \times 128\text{ KiB} = 1\text{ GiB} \approx 1.074\text{ GB/request}$), maximum concurrency is:
  $$B_{\max} = \left\lfloor \frac{56\text{ GiB}}{1\text{ GiB/request}} \right\rfloor = 56\text{ concurrent requests}$$

## 2. The 5-Question Staff Invariant Matrix

| **Dimension** | **Production Specification & Enforcement Mechanism** |
| --- | --- |
| **1. Core Invariant** | Total allocated VRAM (Weights + Activation/CUDA-Graph Reserve + Active KV Cache) must never exceed Usable VRAM, AND both TTFT and TPOT must stay within SLO bounds to maximize **Goodput** (SLO-compliant throughput). |
| **2. Violation Vectors** | (a) **Prefill Interference**: Arriving requests with long prompts (e.g., 32K tokens) hijack whole decode steps for hundreds of milliseconds, causing P99 ITL spikes for streaming users. (b) **Saturation Knee Overload**: Pushing request rate past the saturation knee increases raw tokens/s while pushing every in-flight request's ITL over the SLO, collapsing Goodput to zero. |
| **3. Detection Mechanism** | Monitor queue depth, KV-cache utilization %, and SLO attainment (Goodput) exported directly by the serving engine. Never autoscale on raw GPU utilization %, because a bandwidth-bound decode GPU reports ~100% utilization while idling most of its compute. |
| **4. Recovery Protocol** | Escalate in order: (a) **Chunked Prefill** (split a 32K prefill into fixed 512-token chunks over 64 scheduler iterations interleaved with decode), then (b) **Prefill-Decode (PD) Disaggregation** across separate P-Node and D-Node pools. |
| **5. 10x Invalidating Assumptions** | When long-context prefills and high-concurrency decode streams share a homogeneous cluster, they require conflicting parallelism and scaling signals (TTFT vs. TPOT). Physical **PD Disaggregation** with high-speed RDMA/InfiniBand KV transfer becomes mandatory to isolate SLOs. |

## 3. Google L5 vs. Anthropic Interviewer Pushback Matrix

| **Interviewer Trap Question** | **Naive Mid-Level Answer (Fails / Down-levelled)** | **Senior L5 / Anthropic Bar-Raiser Defense** |
| --- | --- | --- |
| *"A prefix-cache hit in RadixAttention improves which metric—TTFT, ITL, or both?"* | *"It improves both because the GPU does less work overall."* | *"TTFT only. A prefix-cache hit skips prefill compute for the shared prefix, reducing TTFT and freeing prefill capacity. Decode still performs identical weight streaming and KV reads per generated token, so ITL and decode-bound throughput do not change."* |
| *"Why does round-robin load balancing underperform for LLM serving fleets?"* | *"Because some servers might have slightly slower network cards."* | *"Request costs vary ~100x due to unknown output lengths, and round-robin scatters identical system prompts/prefixes across all replicas, destroying prefix-cache hit rates so every replica re-prefills the same prompt. Production fleets require cache-aware routers that score replicas on prefix affinity plus load."* |
