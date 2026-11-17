# 全托管 Google Antigravity 驱动的自适应学习 Harness (`antigravity-interview-harness`)

面向 **Google L5（Senior Software Engineer）** 与 **Anthropic 高级工程师（Senior/Staff SWE）** 系统设计、AI 基础设施及架构评审面试的**零代码高密度知识摄取系统**。

---

## 一、 核心架构：ETCLOVG 七层 Harness 映射

本系统将形式化 Harness 六元组 $\mathcal{H} = (E, T, C, S, L, V)$ 落地到 Google Antigravity 2.0 / CLI 原生原语：

| 形式化组件 ($\mathcal{H}$ 元组) | ETCLOVG 所属层 | Antigravity 原生映射原语 | 核心教学与控制职责 | 安全性不变量 (Safety) 与活性保证 (Liveness) |
| :--- | :--- | :--- | :--- | :--- |
| **E (Execution Loop)** | Execution (数据面) | `/goal` 模式、`agy --mode=auto`、终端沙箱 | 驱动跨轮次自治学习循环；执行辅助 Python/Node 状态脚本。 | **活性**：`/goal` 结合 `Stop` 钩子确保单个知识单元未达验收标准前不提前退出。 |
| **T (Tool Registry)** | Tooling (数据面) | 内置文件/Shell 工具、`.agents/skills/*/SKILL.md` 斜杠命令 | 暴露 `/cram-module`、`/socratic-grill`、`/capture-pitfall` 三大专职教学技能包。 | **最小化原则**：移除冗余宽泛工具，专职子智能体按最小权限裁剪工具集。 |
| **C (Context Manager)** | Context (数据面) | `AGENTS.md`（顶层地图）、`.agents/rules/*.md`（渐进式披露） | 保持静态指令前缀稳定以命中 Prefix Cache；按需加载深层领域大纲。 | **安全性**：单规则文件低于 24 KB，全局与 `always_on` 规则总和控制在 20,000 Token 预算内。 |
| **S (State Store)** | Context / Lifecycle | `.state/mastery_ledger.json`、`.state/session_progress.txt`、`docs/pitfalls/` | 跨会话持久化 12 个核心面试模块的五态掌握状态、历史得分、错题根因与交接记录。 | **安全性**：采用结构化 JSON 存储状态机，避免模型篡改或破坏 Markdown 状态表。 |
| **L (Lifecycle Hooks)** | Lifecycle / Governance | `.agents/hooks.json`（`SessionStart`, `PreInvocation`, `PreToolUse`, `PostToolUse`, `Stop`） | 在模型推理前后与工具调用前后进行确定性拦截、上下文注入、Schema 校验与审计日志写入。 | **安全性**：`PreToolUse` 硬性拦截（`"decision": "deny"`）任何缺少盲测证据或得分 `< 85` 的 `MASTERED` 状态修改。 |
| **V (Evaluation Interface)** | Verification / Observability | `@adversarial-interviewer`、`/grill-me`、`/learn`、`scripts/statusline.sh` | 执行苏格拉底式盲测、设计文档找茬、错题固化及底栏实时遥测展示。 | **独立验证**：由独立上下文窗口的只读子智能体执行盲测评分，避免主智能体自我评判失真。 |

---

## 二、 完整项目目录结构清单

| 序号 | 相对路径 | 组件分类 | Antigravity 发现与加载机制 | 核心工程职责说明 |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `.agents/settings.example.json` (`~/.gemini/antigravity-cli/settings.json`) | 全局/CLI 配置 | CLI 启动时自动加载 (`--mode=auto`) | 配置 `auto` 模式、沙箱开关、细粒度 `Deny > Ask > Allow` 权限矩阵及状态栏挂载。 |
| 2 | `scripts/statusline.sh` | TUI 状态栏 | 由 `settings.json` 调用 | 每 300ms 解析 CLI 状态 JSON 与本地掌握度账本，在终端底栏渲染实时备考仪表盘。 |
| 3 | `AGENTS.md` | 顶层导航地图 | 根目录自动发现，始终激活 (`always_on`) | 控制在 100 行以内的全局知识地图：定义五态状态机、操作契约与 `@` 文件引用指针。 |
| 4 | `.agents/rules/pedagogy-invariants.md` | 核心教学规则 | `.agents/rules/` 自动扫描 (`trigger: always_on`) | 强制执行“零代码高密度输出规范”、数学推导要求与 Staff 级五问不变量框架。 |
| 5 | `.agents/rules/google-l5-distributed-systems.md` | 领域知识规则 | 按需渐进披露 (`trigger: model_decision`) | Google L5 分布式系统核心考点库（Spanner, Monarch, Colossus/GFS, Borg, Cache, Rate Limiter）与公式。 |
| 6 | `.agents/rules/anthropic-ai-infra-and-safety.md` | 领域知识规则 | 按需渐进披露 (`trigger: model_decision`) | Anthropic 推理基建（Roofline, KV Cache, Paged/RadixAttention, PD 分离）与对齐安全考点库。 |
| 7 | `.agents/rules/ledger-schema-guard.md` | 状态安全规则 | 文件模式触发 (`trigger: glob`) | 当读写状态账本与错题集时自动激活，强制执行 JSON 结构完整性和只增不减审计约束。 |
| 8 | `.agents/skills/cram-module/SKILL.md` | 填鸭教学技能 | 自动转换斜杠命令 `/cram-module` | 推进单模块高密度精讲、第一性原理数学推导、架构对比表生成并落盘至 `docs/modules/`。 |
| 9 | `.agents/skills/socratic-grill/SKILL.md` | 盲测验收技能 | 自动转换斜杠命令 `/socratic-grill` | 结合 `/grill-me` 开展三轮苏格拉底盲测、10 倍流量故障注入与 Anthropic 设计文档挑刺。 |
| 10 | `.agents/skills/capture-pitfall/SKILL.md` | 错题固化技能 | 自动转换斜杠命令 `/capture-pitfall` | 捕获盲测失分点，调用黑盒脚本归档错题，并联动 `/learn` 固化为防错规则。 |
| 11 | `.agents/skills/capture-pitfall/scripts/record_pitfall.py` | 技能辅助脚本 | 由 `capture-pitfall` 技能以黑盒方式调用 | 原子化更新 `.state/mastery_ledger.json` 错题计数、生成错题 Markdown 并重算复习排期。 |
| 12 | `.agents/agents/professor-deriver.md` | 专职子智能体 | `.agents/agents/` 自动发现 (`@professor-deriver`) | 独立上下文窗口的数学推导与底层原理精讲专家（配置 `model: pro`）。 |
| 13 | `.agents/agents/adversarial-interviewer.md` | 专职子智能体 | `.agents/agents/` 自动发现 (`@adversarial-interviewer`) | 双重身份严苛面试官（Google L5 SRE + Anthropic 推理架构师），只读工具盲测与评分。 |
| 14 | `.agents/agents/harness-gardener.md` | 专职子智能体 | `.agents/agents/` 自动发现 (`@harness-gardener`) | 后台知识库园丁（借鉴 OpenAI doc-gardening），负责规则修剪与 `docs/DAILY_BRIEF.md` 生成。 |
| 15 | `.agents/hooks.json` | 生命周期配置 | 工作区 `.agents/hooks.json` 自动挂载 | 声明 `SessionStart`, `PreInvocation`, `PreToolUse`, `PostToolUse`, `Stop` 五大拦截器。 |
| 16 | `scripts/harness-hooks.mjs` | 钩子执行引擎 | 由 `.agents/hooks.json` 分发调用 | 统一处理所有生命周期事件的 stdin JSON 解析、状态机校验与 stdout JSON 响应注入。 |
| 17 | `.state/mastery_ledger.json` | 掌握度状态机 | 由钩子脚本与主智能体协同读写 | 预置 12 大 Google L5 / Anthropic 核心模块的五态掌握度状态机与复习排期账本。 |
| 18 | `.state/session_progress.txt` | 跨会话交接志 | 由钩子脚本与主智能体追加读写 | 记录每次会话交接进展与下一步指令。 |
| 19 | `docs/modules/A-01-llm-inference-roofline-kv-cache.md` | 黄金示范档案 | 由主智能体与子智能体按需读取或更新 | 预置模块 `A-01` 的完整数学推导、五问不变量表与面试官反制矩阵，确立输出密度基准。 |
| 20 | `scripts/bootstrap.sh` / `scripts/bootstrap.ps1` | 初始化脚本 | 手动执行一次 | 一键创建目录树、校验 JSON/Hooks 并完成首次 Git 提交。 |

---

## 三、 全托管运行手册

### 1. 启动全自动跨模块推进循环（`/goal` + `Stop` 钩子联动）
```text
/goal Complete the full blind verification loop for active module A-01 until mastery_ledger.json records state MASTERED with quiz_score >= 85, then automatically run /cram-module A-02 to generate docs/modules/A-02-paged-vs-radix-attention.md and complete its Round 1 Socratic probe.
```

### 2. 交互式苏格拉底卡片盲测与设计文档找茬（`/grill-me` + `/socratic-grill`）
```text
/grill-me /socratic-grill Run an Anthropic Design Doc Review and capacity math blind test on module A-03 (Prefill-Decode Disaggregation and 8-GPU Large/Small Model Credit Scheduling).
```

### 3. 非阻塞式艾宾浩斯定时唤醒与错题突击（`/schedule`）
```text
/schedule in 25 minutes, interrupt my reading of docs/modules/G-01-spanner-truetime-external-consistency.md and launch @adversarial-interviewer to test me on Paxos leader abdication s_max wait and lock-free safe time t_safe.
```

```text
/schedule every day at 9am, invoke @harness-gardener to scan .state/mastery_ledger.json and docs/pitfalls/, update docs/DAILY_BRIEF.md, and immediately quiz me on the highest-mistake-count module.
```

### 4. 多智能体并行生成全套高密度档案（`/swarm` 与 `/boost`）
```text
/swarm Spawn three parallel workers (@worker-spanner, @worker-monarch, @worker-colossus) to generate the complete high-density dossiers for G-01, G-02, and G-03 under docs/modules/ following .agents/rules/pedagogy-invariants.md, and have @verifier audit every mathematical formula and 5-question invariant table before signing off.
```
