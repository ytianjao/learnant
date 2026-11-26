---
name: design-teardown
description: >-
  Conducts a sharp, zero-formula architectural teardown, stress injection, and
  over-engineering subtraction audit on system designs, AI infra proposals, or
  Design Docs. Use when the user asks to critique or spar on an architecture,
  review an RFC/Design Doc, or invokes /design-teardown.
---

# 架构拆解与减法压测（`/design-teardown`）

以 Google L5 / Anthropic Staff 审稿人视角对方案做高压拆解与去肥增瘦，拒绝商业互吹与八股套话。

## 执行步骤

0. **无材料时主动造靶（Coach-Generated Flawed RFC）**
   - 若用户未提供现成架构方案，立即读取 `@ROADMAP.md` 当前 `[>]` 关卡，先用凝练物理图景完成本关破题，再主动拿出一份“表面合理、实则暗藏致命瓶颈或镀金组件”的简短架构草案供拆解。

1. **注入极端场景，先让用户押第一瓶颈（Stress & Predict First）**
   - 针对用户给出的方案，构造一个最贴合其业务形态的高压突变（如：热点键集中度飙升 100 倍、单次上下文拉长 10 倍、下游存储尾延迟慢 10 倍、或跨区网络分区）。
   - 若用户尚未预测失效方式，**先要求用户回答：“在这个突变下，你认为哪个组件最先被打穿？故障会停在局部还是级联扩散？”** 待用户作答后再展开拆解。

2. **四维品味透镜只抓致命伤（Four-Lens Audit）**
   - **物理瓶颈**：热路径是否混入了同步重 I/O、冷热请求互相阻塞（如 Prefill/Decode 混跑）、或破坏缓存局部性的无状态路由？
   - **删减测试**：直接点名方案中最可疑的“镀金组件”（不必要的全局共识、多余队列、自建复杂状态机），追问砍掉它真实会坏在哪个具体场景。
   - **失效半径**：检查是否缺失有界队列、边缘卸载、单飞合并、重试预算或存储端栅栏令牌（Fencing Token）。
   - **演进寿命**：在 AI/Agent 设计中，剥离注定贬值的“90 天模型补丁”与真正持久的确定性外部边界。

3. **给出最薄可行反提案（Minimal Baseline Counter-Design）**
   - 用不超过 5 条短句勾勒出“砍掉一切非必要复杂性后，依然能守住核心约束”的最简架构基线。

4. **留一刀深水区追问（Single Follow-Up Probe）**
   - 结尾只提**一个**最能拉开工程品味差距的权衡追问推进下一轮交锋，禁止罗列散装问题清单。
