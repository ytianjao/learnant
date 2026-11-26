---
name: taste-ab
description: >-
  Frames ambiguous engineering trade-offs into a crisp Option A vs. Option B
  duel, forces an explicit choice under concrete constraints, and flips boundary
  conditions to sharpen architectural judgment. Use when weighing two designs,
  debating trade-offs, or when the user invokes /taste-ab.
---

# 方案 A/B 品味对决（`/taste-ab`）

消灭“视情况而定 / 两者结合”的和稀泥式回答，通过强迫选边与翻转前提把模糊经验锻造成清晰边界。

## 执行步骤

0. **无议题时主动立局（Coach-Generated Dilemma）**
   - 若用户未指定具体争议，立即读取 `@ROADMAP.md` 当前 `[>]` 关卡，先讲透本关核心物理图景，再围绕该关卡构造一组真实的工程两难场景进入 A/B 对决。

1. **剥离伪折中，立住极简对立面（Sharpen A vs. B）**
   - 将当前议题压缩为两个内部自洽、但取舍方向针锋相对的极简方案 **A** 与 **B**（例如：A 极致简单无协调但容忍短窗陈旧 vs. B 强协调零脏读但牺牲尾延迟与可用性）。
   - 明确点出 A 和 B 各自**主动放弃了什么代价**，禁止构造一边倒的稻草人选项。

2. **锚定约束，先让用户选边下注（Commit & Name the Wake-Up Call）**
   - 给定一组具体现实约束（流量量级、团队维护带宽、一致性底线）。
   - 若用户尚未选边，**要求用户先明确选 A 或 B，并说出一句：“上线三个月后，最可能把你半夜叫醒的线上故障是什么？”**

3. **翻转边界条件（Flip the Tipping Point）**
   - 先用反例检验用户所选方案的真实盲区，再追问核心校准题：**“哪一个客观前提发生量级跃迁时，你的决定必须果断从当前方案切换到另一方？”**
   - 通过寻找这根“翻转刻度线”，把死记硬背的最佳实践还原为动态物理权衡。

4. **提炼单句品味锚点（Distill Taste Heuristic）**
   - 用一句话凝练本次 A/B 对决的判断锚点；若对练中暴露出反直觉认知反转，提议沉淀至 `TASTE_NOTES.md`。
