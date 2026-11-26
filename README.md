# `learnant` — 工程品味与系统直觉实验室（v2 Minimal Edition）

面向 **Google L5（Senior SWE）** 与 **Anthropic Senior/Staff SWE** 级别演练的极简对练工作区，聚焦 **AI 推理与训练基建**、**Agent Harness 工程**与**大规模分布式系统**。

---

## 一、 为什么从 v1 重构到 v2

v1 曾构建了一套重达 28 个文件、1800+ 行的“全托管自适应学习 Harness”（五态掌握度 JSON 状态机、`PreToolUse`/`Stop` 生命周期钩子、85 分硬性门禁、3 个专职子智能体与 6 套重型流程）。实战很快暴露了两个本质问题：

1. **品味无法靠状态机审批出来**：高阶面试与真实架构决策考察的不是默写推导模板或凑够 `quiz_score >= 85`，而是在约束模糊时直指第一物理瓶颈、预判级联失效、以及敢于砍掉冗余抽象的判断力。
2. **控制面越重，信噪比越低**：重型外层脚手架（Outer Harness）不仅吞噬上下文注意力，甚至在自清理时因 `PreToolUse` 会话快照机制造成了整场会话的不可恢复自锁（完整复盘见 [`TASTE_NOTES.md`](./TASTE_NOTES.md)）。

v2 彻底删掉状态账本、拦截钩子与打分仪式，收敛为两条核心原则：
- **先预测，后验证（Predict-Before-Verify）**：不下注不看答案，用真实的“预期偏差（Prediction Error）”替代被动阅读。
- **四维极简品味透镜（4-Lens Taste Filter）**：只追问**物理瓶颈、删减测试、失效半径、90 天寿命**。

---

## 二、 极简仓库地图

整个工作区仅保留 7 个核心 Markdown 资产与按需实操目录，遵循**渐进式披露（Progressive Disclosure）**——常驻上下文仅约 30 行，其余卡片与工作流全部按需加载：

```text
learnant/
├── AGENTS.md                                  # 常驻极简品味透镜与“先预测后验证”交互契约（<55 行）
├── TASTE_NOTES.md                             # 真实反模式与预测偏差账本（已收录 v1 两条重构教训）
├── README.md                                  # 项目演进说明与日常使用手册
├── docs/
│   └── SYSTEMS_INTUITION.md                   # 零公式 AI 基建、Agent Harness 与分布式定性直觉卡片
├── .agents/
│   └── skills/
│       ├── trace-autopsy/SKILL.md             # /trace-autopsy：轨迹与故障“第一多米诺骨牌”尸检
│       ├── design-teardown/SKILL.md           # /design-teardown：架构方案四维拆解与减法压测
│       └── taste-ab/SKILL.md                  # /taste-ab：模糊权衡 A/B 极简对决与边界翻转
├── autopsies/                                 # 按需归档真实轨迹/线上故障尸检记录
├── teardowns/                                 # 按需归档架构拆解与反提案手稿
└── labs/                                      # 按需存放最小验证实验
```

---

## 三、 日常对练用法

### 1. 架构拆解与减法压测（`/design-teardown`）
把你的系统方案、RFC 草稿或面试回答丢进来，先押注第一瓶颈再接受反例追问：
```text
/design-teardown 我打算给多轮 Agent 集群前置一层无状态轮询网关，并在推理热路径上同步写审计日志到对象存储。请按四维透镜拆解。
```

### 2. Agent 轨迹与线上故障尸检（`/trace-autopsy`）
复盘一次死循环、上下文爆炸、Prefix Cache 失效或控制面锁死现场：
```text
/trace-autopsy 这是刚才一次长任务在切分支并清理配置后连续工具报错的轨迹，帮我定位第一张倒下的多米诺骨牌。
```

### 3. 模糊架构取舍 A/B 对决（`/taste-ab`）
拒绝“视情况而定”的空泛折中，在具体量级约束下被迫选边并寻找翻转阈值：
```text
/taste-ab 针对跨区多租户限流器：方案 A 纯边缘本地令牌桶配异步配额同步，方案 B 强一致中心化配额扣减。按日活千万级 API 网关做品味对决。
```

### 4. 定性直觉热身与偏差沉淀
- 随时结合 [`docs/SYSTEMS_INTUITION.md`](./docs/SYSTEMS_INTUITION.md) 中的卡片自测题做 3 分钟定性盲猜（先写出你的因果链，再让 Agent 挑刺）。
- 凡是在实战或对练中发生“我以为会卡在 A，结果死在 B”的真实反转，直接追加进 [`TASTE_NOTES.md`](./TASTE_NOTES.md)。
