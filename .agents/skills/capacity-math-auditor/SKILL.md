---
name: capacity-math-auditor
description: Audits and derives back-of-the-envelope LLM inference capacity math (KV-cache footprint across MHA/GQA/MLA, max concurrent tokens/requests, Roofline arithmetic intensity ridge points, single-stream decode ceilings, and RDMA PD transfer budgets).
---

# LLM Inference & Distributed Systems Capacity Math Auditor (`/capacity-math-auditor`)

Use this skill when auditing or deriving capacity math for LLM serving clusters or planet-scale distributed systems.

## Mandatory 4-Equation Verification Checklist

1. **Roofline Ridge Point & Phase Bottleneck**:
   $$I_{\text{ridge}} = \frac{\text{Peak Compute (FLOPS)}}{\text{Peak HBM Bandwidth (Bytes/s)}}$$
   - Verify whether the workload's Arithmetic Intensity $I = \text{FLOPs}/\text{Byte}$ is `< I_ridge` (Memory-Bandwidth-Bound, e.g., Decode) or `> I_ridge` (Compute-Bound, e.g., Prefill).
2. **Per-Token KV Cache Footprint**:
   $$\text{KV}_{\text{token}} = 2 \times L \times n_{\text{kv}} \times d_{\text{head}} \times b$$
   - Explicitly check whether the architecture uses MHA ($n_{\text{kv}} = n_q$), GQA ($n_{\text{kv}} < n_q$), or MLA (low-rank latent vector $d_c + d_R$).
3. **Max Concurrent Tokens & Requests per Node**:
   $$N_{\text{tokens, max}} = \frac{\text{VRAM}_{\text{usable}} - \text{VRAM}_{\text{weights}} - \text{VRAM}_{\text{activations/CUDA\_graph}}}{\text{KV}_{\text{token}}}, \quad B_{\max} = \left\lfloor \frac{N_{\text{tokens, max}}}{S_{\text{avg}}} \right\rfloor$$
4. **Single-Stream Decode Speed & RDMA Transfer Latency**:
   $$\text{Tokens/s}_{\max}(B=1) = \frac{\text{Bandwidth}_{\text{HBM}}}{\text{Bytes}_{\text{weights}}}, \quad T_{\text{RDMA}} = \frac{S_{\text{prompt}} \times \text{KV}_{\text{token}}}{N_{\text{NIC}} \times \text{BW}_{\text{NIC}}}$$
