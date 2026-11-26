---
name: trace-autopsy
description: >-
  Performs a surgical root-cause autopsy on failed, looping, slow, or deadlocked
  Agent execution traces, tool-call trajectories, or production incident logs.
  Use when the user shares a trace, log, or failure scenario to diagnose what went
  wrong, or explicitly invokes /trace-autopsy.
---

# 轨迹与故障尸检（`/trace-autopsy`）

用最小证据链定位“第一张倒下的多米诺骨牌”，严禁一上来倾倒泛泛而谈的排查清单。

## 执行步骤

0. **无材料时主动造景（Coach-Generated Incident）**
   - 若用户未附带现成日志或轨迹，立即读取 `@ROADMAP.md` 当前 `[>]` 关卡，先用大白话讲清该关底层物理机制，再主动编排一段逼真的线上事故时间线或异常 Agent 轨迹作为尸检靶子。

1. **定格分叉点，先索要死因预测（Freeze & Predict First）**
   - 用不超过 3 句话还原轨迹中的关键异常表象，标出“预期行为与实际轨迹第一次分叉”的位置。
   - 若用户尚未给出判断，**必须先停下来抛出一个具体的死因单选题或定性提问**（例如：“在拆解之前，你判断第一根因是上下文噪音淹没约束、前缀缓存被动态字段击穿、还是控制面状态快照与磁盘失步？”），等待用户下注后再揭晓。
   - 若用户已在输入中亮出猜测，直接进入第 2 步验证其猜测。

2. **追查第一张多米诺骨牌（First Domino Over Last Symptom）**
   - 严格区分**末端报错表象**（超时、重试耗尽、模型胡言乱语、权限拒绝）与**最早被破坏的系统不变量**（如：工具契约歧义、无界输出污染工作内存、非幂等副作用重入、或运行态配置热删改自锁）。
   - 用单条因果链把“初始触发点 → 放大机制 → 最终死状”串起来。

3. **开出做减法的最小修复处方（Subtraction-First Fix）**
   - 优先评估能否通过**删掉脆弱中间层、收窄工具输入边界、或加装沉默通过/精准报错的事后传感器（Sensor）**根治问题。
   - 严禁把“在系统提示词里多加几条感叹号禁令”当作根治方案。

4. **偏差归档确认（Optional Taste Note）**
   - 若本次尸检推翻了最初的直觉预测，用四行摘要勾勒教训，询问用户是否追加写入 `TASTE_NOTES.md`。
