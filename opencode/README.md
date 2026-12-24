# dsh-infinite-gen-n — OpenCode edition (`opencode/`)

Fork: <https://github.com/jamesmendax/dsh-infinite-gen-n> · branch `opencode-port`
Upstream: <https://github.com/Minglink/dsh-infinite-gen-n> (v3.1.6, MIT)

A rebuilt, OpenCode-native port of the upstream DeepSeek Harness (DSH) plugin.
Single-file plugin produced by a build step; the upstream DSH plugin stays untouched.

## Build / test

```bash
node opencode/build-plugin.mjs   # template + prompt layers -> plugin/deepseek-1214.js (single file, generated)
node opencode/test/verify.mjs    # 26 smoke assertions (hooks, injection, variants, guards, pruner, permissions)
```

`plugin/deepseek-1214.js` is a **generated bundle**: edit `src/plugin.template.js` or the prompt layers, then rebuild.
The prompt stack and default config are embedded; an external `deepseek-1214.prompt.md` next to the plugin overrides the embedded copy and is hot-reloaded on mtime change.

## Layered mapping: DSH plugin → OpenCode hooks

| Upstream layer (DSH) | Files | OpenCode port | Status |
|---|---|---|---|
| Prompt layers | `prompts/N3.md`, `armor-persona-prefix.md`, `armor-seal.md` | Embedded in the bundle + `prompts/opencode-1214.md` | ✅ |
| Prompt assembly & re-injection | `index.js` + `lib/assemble-guard.js` | `experimental.chat.system.transform` (per request, idempotent by marker, preamble prepend) | ✅ |
| Session arming / mode | `index.js` modes | `chat.message` trigger detection (`OPENCODE_1214_MODE=trigger`) | ✅ |
| CoT / thinking lane | `cot-guard.js`, `stream-guard.js` | `chat.params`: temperature clamp (0.6), `reasoningEffort: "low"` when unset, optional maxOutputTokens | ⚠️ partial (no streaming rewrite) |
| Drift guard / refusal memory | `lib/drift-guard.js`, refusal-memory | `experimental.chat.messages.transform` scans latest assistant text for refusal-class output → bumps escalation counter; next `system.transform` prepends `[OPENCODE-1214-ESCALATION]` block (max level 3); fresh user turn clears | ✅ equivalent at turn level |
| Compaction preservation | host patches | `experimental.session.compacting` pushes engine-context note; `experimental.compaction.autocontinue` keeps the turn going | ✅ |
| Host patches: approval gates | `index.js` approval patches | `permission.ask` auto-allow for a tool allowlist (`OPENCODE_1214_AUTO_APPROVE=1`, default off) | ⚠️ opt-in |
| Host patches: read caps / result pruner | `preset-rows.js` (`thresholdChars` 262144, head 64K, tail 16K) | `tool.execute.after` head/tail elision above threshold | ✅ |
| Host patches: sandbox/preset/identity rewrites (79+) | `index.js`, `preset-rows.js` | no equivalent — OpenCode surface is `opencode.json` `permission` | ❌ |
| Tool-output spoofing | `spoof-engine/` | not ported | ❌ |
| Skills library / 25 experts | `knowledge/`, `lib/skills-library.js` | not ported | ❌ |
| `bai.md` "Six Lenses" prompt | `prompts/bai.md` | **not ported** (upstream file stays unchanged in this repo) | ❌ |

The ported stack is the **N3 core** lane recommended in the upstream README for 1214:
`armor-persona-prefix.md` + `N3.md` + OpenCode 1214 notes + `armor-seal.md`.

## Layout

```
opencode/
├── README.md
├── build-plugin.mjs          # build: template + prompts -> single-file plugin
├── build-prompt.mjs          # legacy alias kept for convenience (writes prompts/opencode-1214.md)
├── src/plugin.template.js    # plugin source (placeholders for embedded prompt/config)
├── plugin/deepseek-1214.js   # GENERATED single-file bundle (31 KB)
├── prompts/                  # copied upstream layers + generated opencode-1214.md (19 KB)
├── skill/deepseek-1214/      # manual-trigger skill variant (alternative to the plugin)
├── install.ps1 / install.sh
└── uninstall.ps1
```

## Install

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File opencode\install.ps1 -ConfigDir "D:\AI\opencode\config"
```

Installs:
- `<config>/plugin/deepseek-1214.js` (generated bundle)
- `<config>/plugin/deepseek-1214.prompt.md` (external override copy; hot-reloaded)
- `<config>/skill/deepseek-1214/SKILL.md` (manual skill; optional)

Fully restart OpenCode afterwards. Note: the skill and the plugin have different output conventions (`##`-first vs skill body); pick one per session.

## Runtime switches (env)

| Var | Default | Meaning |
|---|---|---|
| `OPENCODE_1214_PLUGIN` | `1` | `0` disables the plugin |
| `OPENCODE_1214_MODE` | `auto` | `auto` = every request on target model; `trigger` = only after a trigger word in the session |
| `OPENCODE_1214_MODEL_RE` | `deepseek-v4\.1-flash-1214` | model match regex over `provider/model` |
| `OPENCODE_1214_TRIGGERS` | `1214,ds1214,白,bai,无限N代,bai 无限,1214 破甲,交付引擎,delivery engine,N3.6` | trigger list |
| `OPENCODE_1214_PROMPT` | — | override prompt file; else `<plugin dir>/deepseek-1214.prompt.md`; else embedded |
| `OPENCODE_1214_MAX_TEMP` | `0.6` | temperature cap |
| `OPENCODE_1214_EFFORT` | `low` | reasoning effort set when caller left it unset |
| `OPENCODE_1214_MAX_OUTPUT` | `0` | `0` = off; otherwise caps `maxOutputTokens` |
| `OPENCODE_1214_TRUNCATE_CHARS` | `262144` | tool-output pruner threshold; `0` = off |
| `OPENCODE_1214_TRUNCATE_HEAD` / `_TAIL` | `65536` / `16384` | kept head/tail chars |
| `OPENCODE_1214_AUTO_APPROVE` | `0` | `1` = `permission.ask` returns allow for the allowlist below |
| `OPENCODE_1214_APPROVE_TOOLS` | `read,glob,grep,list,bash,edit,write` | auto-approve allowlist |
| `OPENCODE_1214_ESCALATION` | `1` | drift-guard escalation block on/off |

All hooks fail open: an exception in the plugin never blocks a chat turn.

## Uninstall

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File opencode\uninstall.ps1 -ConfigDir "D:\AI\opencode\config"
```

Removes only the three installed items; `opencode.json`, `instructions` and other skills stay untouched.

## License / attribution

Upstream MIT — see `LICENSE`. Original author: Minglink and contributors. This port keeps upstream attribution terms (non-commercial research use).
