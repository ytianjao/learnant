# 跨越模型吞噬周期：16 周（四阶段）零代码高密度知识摄取与转型蓝图 (`ROADMAP_16_WEEKS.md`)

> 源自第二篇核心参考文档：[《跨越模型吞噬周期：面向 Google 与 Anthropic 高级工程师面试的零代码高密度知识摄取与转型蓝图》](https://docs.google.com/document/d/1QFxJctwgFwYRF5dWOBlZCWoGlUFtd5BRO1f6RE3ZrFw/edit?usp=sharing)

---

## 一、 四大不可被模型权重吞噬的工程护城河

当 `Agent = Model (CPU) + Context (RAM) + Harness (OS)` 成为共识，通用提示词技巧与外部 JSON 修复器只是生命周期 90 天的临时制品（`90-day artifacts`）。五年后端工程师的核心壁垒在于深耕模型权重无法内化的四大外部系统工程：
1. **模型外部的确定性控制面（Control Plane: Observability, Verification, Governance）与安全沙箱**（`PreToolUse` 硬拦截、草稿/提交分离、凭证代理隔离）。
2. **智能体可读环境（Environment Legibility）、架构不变量（Invariants）与“传感器优于指南（Sensors over Guides）”**。
3. **跨会话持久记忆架构（Cross-Session Memory）与 7 层稳定前缀缓存经济学（Prefix Cache Ordering）**。
4. **AI 推理基础设施（AI Infra）、GPU 硬件物理极限（Roofline / HBM / SRAM / RDMA）与算力调度经济学**。

---

## 二、 16 周（四阶段）填鸭式学习计划与里程碑验收标准

### 第一阶段（第 1–4 周）：大模型底层物理、GPU 算力经济学与高并发推理基础设施（对应模块 `A-01`..`A-04`）

| 周次 | 映射模块 | 核心填鸭模块 | 关键概念、机制与架构权衡清单 |
| :--- | :--- | :--- | :--- |
| **第 1 周** | `A-01`, `A-05` | **Transformer 注意力演进与 GPU 硬件物理边界** | MHA（Llama-2-7B `512 KiB/token`）、GQA（Llama-3.1-8B `128 KiB/token`, 70B `320 KiB/token`）、DeepSeek MLA（低秩压缩至 `~69 KiB/token`，削减 `93.3%` KV 显存）；RoPE、ALiBi 与 YaRN；FlashAttention-1/2/3 片上 SRAM Tiling 与 Hopper FP8 异步执行；Prefill（计算密集，决定 TTFT）与 Decode（显存带宽密集，决定 ITL/TPOT）的算术强度差异（H100 BF16 拐点 `295.2 FLOPs/Byte`）。 |
| **第 2 周** | `A-01`, `A-02` | **容量估算数学与显存分页引擎（vLLM & SGLang）** | 三大推理容量公式（单 Token KV 显存、单卡最大并发 Token/请求上限、单流 Decode 速度物理上限）；vLLM `PagedAttention`（消除 `60%–80%` 碎片浪费、Beam Search 下引用计数与 CoW 节省 `55%` 显存）；SGLang `RadixAttention`（基数树前缀共享，`50%–99%` 命中率）。 |
| **第 3 周** | `A-03` | **高并发动态批处理、分块预填充与 PD 分离架构** | Continuous Batching（64 个 Decode 请求共享一次权重读取）；`Chunked Prefill`（将 `32K` Prefill 切分为 64 个 `512` Token 块平抑 P99 ITL）；`Prefill-Decode (PD)` 物理分离架构（Splitwise/Mooncake：P-Nodes 与 D-Nodes 解耦 + RDMA/InfiniBand KV 传输）与 8 卡大小模型积分抢占混部调度。 |
| **第 4 周** | `A-02`, `A-04` | **量化权衡、投机采样、Cache-Aware 路由与流式安全管道** | INT4 仅权重量化（W4A16 仅加速 Decode）vs FP8 W8A8（同时加速 Prefill 与 Decode）；投机采样在大 Batch 下的劣化边界；Round-Robin 破坏 Prefix Cache 与 `Cache-Aware Router`；基于队列深度、KV 占用率与 `Goodput` 的扩缩容；零 TTFT 惩罚多层流式安全审核与十亿级异步合规日志流。 |

- **Milestone 1 验收标准**：3 分钟内不看笔记盲推任意给定模型在 H100 80GB 上的 KV 容量与单流 Decode 极限吞吐；在 `/grill-me /socratic-grill` 下连续通过 `A-01`..`A-04` 架构追问。

---

### 第二阶段（第 5–8 周）：Agent Harness 工程学、形式化分类体系与开源架构逆向解剖（对应模块 `H-01`, `H-02`）

| 周次 | 映射模块 | 核心填鸭模块 | 关键概念、机制与架构权衡清单 |
| :--- | :--- | :--- | :--- |
| **第 5 周** | `H-01` | **Harness 形式化完备性矩阵、成熟度模型与 10 条运行时铁律** | 六元组模型 $\mathcal{H} = (E, T, C, S, L, V)$ 与 LTS 标记迁移系统语义（安全性不变量 vs 活性保证）；`ETCLOVG` 七层分类体系；Harness 成熟度 Level 0–5 与 **10 条运行时铁律**。 |
| **第 6 周** | `H-01` | **OpenAI 与 Anthropic 的长周期智能体工程内幕** | OpenAI Codex：`100` 行 `AGENTS.md` 目录地图、`docs/` 版本化真相库、机械化 Linter 单向依赖不变量、后台 `doc-gardening` 园丁；Anthropic 长周期 Agent：`Initializer + Coding Agent` 双阶段架构、`claude-progress.txt`、防篡改 JSON 状态机与 `Planner / Generator / Evaluator` 三角色解耦。 |
| **第 7 周** | `H-01` | **上下文工程、14 字段结构化压缩交接与 Prefix Cache 7 层排序** | 12 层上下文栈与 8 类记忆分类；7 步自动压缩算法与 **14 字段结构化交接文档**；大体积工具输出的首尾 Token 保留与文件系统卸载（`Head/Tail Offloading`）；**Prefix Cache 7 层稳定前缀排序规则**与 Codex MCP 工具乱序导致缓存全 Miss 案例。 |
| **第 8 周** | `H-01` | **工具设计 UX (ACI)、MCP/A2A 协议内核与多智能体拓扑反模式** | 移除 `80%` 冗余宽泛工具、`SKILL.md` 渐进式披露（`+16.2 pp` 提升）；MCP JSON-RPC 2.0 五大原语与远程 OAuth 2.1 双角色安全隐患；MCP（`2–15 ms`）vs A2A（`50–200 ms`）；超过 4 次交接（Handoffs）的级联失败反模式。 |

- **Milestone 2 验收标准**：完整默写 $\mathcal{H} = (E, T, C, S, L, V)$ 六元组、ETCLOVG 七层架构、14 字段压缩交接模板及 Prefix Cache 7 层排序规则；通过企业级长周期编码智能体底座设计盲测。

---

### 第三阶段（第 9–12 周）：Google 行星级分布式系统与 Anthropic 渐进式系统编码心智蓝图（对应模块 `G-01`..`G-06`, `C-01`, `C-02`）

| 周次 | 映射模块 | 核心填鸭模块 | 关键概念、机制与架构权衡清单 |
| :--- | :--- | :--- | :--- |
| **第 9 周** | `G-01`, `G-03` | **Google 分布式存储（Colossus/GFS）与全球强一致数据库（Spanner）** | GFS/Colossus（元数据分离、Reed-Solomon 纠删码、端到端 Checksum 自愈）；Spanner（Directory 分片与 `Movedir` 在线迁移、TrueTime $[earliest, latest]$ 误差界 $\epsilon$、外部一致性三大支柱：$2\epsilon$ Commit Wait、Paxos Leader 退位约束 $s_{\max}$、无锁只读事务安全时间 $t_{\text{safe}}$）。 |
| **第 10 周** | `G-02`, `G-04`, `G-05`, `G-06` | **行星级时序监控（Monarch）、Borg 调度、分布式缓存与全球限流** | Monarch 三层架构（区域内存 Leaves + Ingestion Router 就近摄取 + 指数桶直方图 $O(B)$ 聚合 P99）；Borg 等价类可行性缓存与 Fencing Token；有界负载一致性哈希与 McLease/XFetch 防雪崩；双层限流器与 XOR/Cuckoo Filter。 |
| **第 11 周** | `A-06` | **Anthropic Design Doc Review（设计文档找茬轮）专项突破** | 四维找茬矩阵：（1）容量与带宽算术审计；（2）状态与缓存一致性审计；（3）背压与级联故障审计；（4）安全审核管道多层延迟权衡与零停机热更新。 |
| **第 12 周** | `C-01`, `C-02` | **零代码攻克渐进式系统编码（CodeSignal 4 关 OA）与 Google L5 算法蓝图** | Anthropic CodeSignal 四关通杀 MVCC 终态蓝图 `Map<String, NavigableMap<String, NavigableMap<Long, ValueEntry>>>`；堆栈采样转追踪事件（`LCP` 最长公共前缀 $O(N \times D)$ 状态机）；三级漏斗文件去重；Google L5 双最小堆 `Meeting Rooms III`、扫描线与边界 Flood-Fill。 |

- **Milestone 3 验收标准**：15 分钟内揪出陌生设计文档中至少 5 处容量/一致性/背压漏洞并给出定量修复方案；5 分钟内无代码口述 CodeSignal 四关 MVCC 状态机与 Google L5 核心算法不变量。

---

### 第四阶段（第 13–16 周）：强化学习后训练对齐、评估工程与 Anthropic 安全/文化面终极闭环（对应模块 `A-05`, `A-06`, `H-02`）

| 周次 | 映射模块 | 核心填鸭模块 | 关键概念、机制与架构权衡清单 |
| :--- | :--- | :--- | :--- |
| **第 13 周** | `A-05` | **从 RLHF/Constitutional AI 到 DeepSeek GRPO 与 RLVR** | PPO（4 模型显存开销）、Anthropic Constitutional AI（RLAIF 宪法自我批评修正）、DPO（闭式 Bradley-Terry 损失）、GRPO（砍掉 Critic 节省 50% 显存，组内归一化相对优势 $\hat{A}_i$）、RLVR、DAPO 与过程奖励模型（PRM）。 |
| **第 14 周** | `H-02` | **训练 Harness vs 生产 Harness 的对称失效与由内而外对齐** | 训练探索面（Exploration Surface）vs 生产约束面（Constraint Surface）；训练期过度束缚（`Over-shackling` 剥夺错误恢复梯度）vs 生产期防护不足（`Under-fencing`）；1PH 与 3PH 分布外偏移及 `HUC/HBC` 解耦。 |
| **第 15 周** | `H-02` | **评估工程（V-Layer）、Benchmark-Merge 鸿沟与自动 Harness 优化** | OSWorld `28%` 自动评估假阴性率；METR `24.2 pp` 基准测试-实际合并鸿沟（每年扩大 `9.6 pp`）；Google `Harness²` 与 Meta-Harness 无真值递归自动优化。 |
| **第 16 周** | `A-06`, `H-02` | **Anthropic AI 安全前沿论文精读与 Culture Round 实战打磨** | 精读 Anthropic `RSP (ASL-2/3/4)`、Apollo Research《In-Context Scheming》、Palisade《Shutdown Resistance》、Potter et al.《Peer-Preservation》、Orseau & Armstrong《Safely Interruptible Agents》；12 类威胁模型与 6 层防御护栏；打磨 5 个“安全/质量优先于上线速度”的 STAR 故事。 |

---

## 三、 终极参考资源库（R-01 至 R-12）

| 编号 | 模块 | 权威文献 / 工程报告 / 开源代码库 | 推荐 Antigravity 武器组合 |
| :--- | :--- | :--- | :--- |
| **R-01** | `A-02` | *PagedAttention* (Kwon et al., SOSP 2023) & `vllm-project/vllm` | Plan Mode + `/capacity-math-auditor` |
| **R-02** | `A-02` | *FlashAttention-1/2/3* (Dao et al., 2022–2024) | `/generative_ui` 状态机与分块可视化 |
| **R-03** | `A-03` | *Splitwise* (ISCA 2024) & *Mooncake* (PD Disaggregation) | `/cram-module A-03` + `/socratic-grill` |
| **R-04** | `A-01`, `A-02` | *SGLang* (RadixAttention) & *LLM Inference Serving Guide* (Robulka) | `/grill-me` + `/capacity-math-auditor` |
| **R-05** | `H-01` | *Agent Harness Survey* (Meng et al., arXiv:2605.29682 & Picrew et al., TMLR 2026) | `/cram-module H-01` |
| **R-06** | `H-01` | *Harness engineering: leveraging Codex in an agent-first world* (OpenAI, 2026) | `/learn` 规则固化 |
| **R-07** | `H-01` | *Effective harnesses for long-running agents* (Anthropic, 2025) | `/grill-me` 架构拷问 |
| **R-08** | `H-01` | *The Anatomy of an Agent Harness* (LangChain) & *Marmelab 2026 State of Harness* | `/swarm` 并发对比分析 |
| **R-09** | `H-02` | *Hidden Technical Debt in Agent Harnesses* & *Arena Harness Tax (2026)* | `/cram-module H-02` |
| **R-10** | `H-01` | *Model Context Protocol (MCP) Spec* & `google-gemini/gemini-cli` | Plan Mode 源码逆向解剖 |
| **R-11** | `G-01`..`G-04` | *Spanner* (OSDI 2012), *Monarch* (PVLDB 2020), *Borg* (EuroSys 2015) | `/boost` & `/teamwork` 深度推导 |
| **R-12** | `A-05`, `A-06`, `H-02` | *DeepSeek-R1/GRPO*, *Constitutional AI*, *In-Context Scheming*, *Shutdown Resistance*, *Harness²* | `/anthropic-safety-interviewer` |
