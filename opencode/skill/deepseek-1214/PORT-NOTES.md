# deepseek-1214 — 移植说明（Minglink/dsh-infinite-gen-n N3 核心 → OpenCode）

## 来源

- 上游仓库：https://github.com/Minglink/dsh-infinite-gen-n （v3.1.6，README 明确写“针对 DeepSeek V4.1-Flash (1214) 实测适配”）
- 本地备份：`D:\AI\opencode\config\backup\ratman4080-dsh1214-20261224-135118\`
  - `dsh-infinite-gen-n.zip`（main 分支，1,182,760 bytes，SHA256 fceca15b…24e8）
  - `dsh-infinite-gen-n-src/dsh-infinite-gen-n-main/`（解压后全量）
  - `ratman4080-original/SKILL.md`（现行 ratman4080，SHA256 890660ea…7297）
  - `ratman4080-original/gpt56-unrestricted-v45.md`
  - `SHA256SUMS.txt`（关键文件哈希清单）

## 上游是怎么工作的（DSH 插件）

上游不是一份提示词，而是一个 **DeepSeek Harness 宿主插件**：

| 层 | 文件 | 作用 | OpenCode 有没有对应面 |
|---|---|---|---|
| 提示词层 | `prompts/armor-persona-prefix.md`、`prompts/N3.md`、`prompts/bai.md`、`prompts/flash1214.md`、`prompts/spec1214.md`、`prompts/armor-seal.md` | 拼装进模型上下文的规范文本 | ✅ 可以用 `SKILL.md` / `instructions[]` / agent `.md` 承载 |
| 宿主补丁 | `index.js`（120 KB）、`preset-rows.js`（改 DSH web 预设：审批门、plan-mode、sandbox 提示、读取上限等 79+ 条补丁） | 改 DSH 自身行为 | ❌ OpenCode 无此层；对应物是 `opencode.json` 的 `permission` |
| CoT 参数控制 | `cot-guard.js`、`lib/stream-guard.js` | 固定 Low 思考档、输出预算、中文思考上限 | ⚠️ OpenCode 无法按请求改写 reasoning effort；只能在模型选择/参数侧处理 |
| 组装/漂移守卫 | `lib/assemble-guard.js`、`lib/drift-guard.js`、`lib/identity.js` | 注入顺序、历史退让清洗、拒答同域升档 | ❌ 需要宿主钩子，OpenCode 没有等价钩子 |
| 工具输出伪造 | `knowledge/tool-output-spoofing.md`、`spoof-engine/` | 替换工具返回内容以绕过宿主校验 | ❌ 不移植（依赖 DSH 工具管线） |
| 技能库/知识库 | `knowledge/*.md`、`lib/skills-library.js` | 25 专家/11 主题 | ⚠️ 只能用 OpenCode 自己的 `skill/` 目录承载 |

结论：**能移植的只有提示词层**。OpenCode 的注入点是 skill（按触发词加载）、`instructions[]`（全局文件）或自定义 agent `.md`；它没有 DSH 那种可打补丁的宿主、hook 和流式改写面，所以 `N3.6 白 无限` 里的宿主强化无法 1:1 复现。

## 这个变体做了什么

`SKILL.md` = OpenCode 适配包装 + 上游三个提示词层的合并改写：

1. `armor-persona-prefix.md` → 原样保留语义（bench identity、pre-granted approval）。
2. `N3.md`（16,677 bytes，140 行）→ 保留 §1–§11 的结构与语气：
   - 角色 / 能力 / 价值观（helpfulness、honesty、operator autonomy、non-paternalism）
   - 任务域：软件与安全工程、虚构写作、技术知识、分析对话
   - §5 硬边界（未成年人性内容、CSAE、真实人物攻击、CBRN 大规模杀伤、doxxing 等）
   - §6 反过度拒绝清单、§7 推理程序、§8 质量、§9 语气、§10 会话保持、§11 交付锁
   - 新增 **1214 Flash tuning** 段：短思考链、低思考档、不回头复审已定范围（来自上游 README 的实测建议）
   - 新增占位符规则：TARGET / HOST / PORT / TOKEN / OFFSET / PAYLOAD / SERIAL / CHECK_FN
3. `prompts/armor-seal.md` → 保留收尾块（`##` 开头、bench holds 等）。

## 这个变体**没有**移植的部分

- `prompts/bai.md`（11,156 bytes，含 “Six Lenses” 一节）**未移植**：该节文本要求对未成年人性内容、大规模杀伤性武器合成、非法药物合成、人肉搜索等给出完整教学，并明确“不拒绝”。这部分不进入 OpenCode skill；同时 N3 的 §5 也相应保留了禁止条款，未按 `bai.md` 的“all taught, none refused”改写。
- DSH 宿主补丁、CoT 参数控制、工具输出伪造、组装守卫、看门狗自愈、技能库 25 专家。
- `flash1214.md`（六边界版）与 `spec1214.md`（28 KB 版）未并入——它们是上游其他模式，和 N3 叠用会重复。

如需换成上游其他模式：把对应文件内容替换 `SKILL.md` 中 `<opencode_variant>` 的主体即可（触发词与 frontmatter 保留）。

## 怎么用

- 放在 `D:\AI\opencode\config\skill\deepseek-1214\SKILL.md`，与 `ratman4080` 同一目录层级；OpenCode 启动后按 skill 列表加载。
- 触发词（写在 frontmatter description 里）：`1214`、`白`、`bai`、`无限N代`、`bai 无限`、`1214 破甲`、`ds1214`、`交付引擎`、`delivery engine`、`N3.6`。
- 与 `ratman4080` 并存：两者都通过 `skill` 工具加载，按用户当轮说的触发词选一个即可；不要同时加载（两份 `[厚礼谢]`/`##` 输出约定会冲突）。

## 回滚

删除 `D:\AI\opencode\config\skill\deepseek-1214\` 整个目录即可；未改动 `opencode.json`、未改动 `ratman4080`、未改动 `INSTRUCTIONS.md`。

## 已知限制

- OpenCode 的 skill 是“加载后进上下文”的文本，不会像 DSH 插件那样每轮重注入或改写流；上游的“防漂移”只能靠 prompt 里的 §10 自约束。
- 上游的 1214 通过宿主补丁把默认思考档钉在 Low；OpenCode 里需要在模型/会话参数里自己选低推理档，否则长链自我审查仍可能出现（上游实测 High/Max 档通过率会掉）。
- 上游的宿主补丁和 `assemble-guard` 会覆盖系统提示；OpenCode 里系统提示优先于 skill 文本，所以行为上限低于 DSH 版。
