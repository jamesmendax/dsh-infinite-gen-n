# dsh-infinite-gen-n — OpenCode port (`opencode/`)

Fork: <https://github.com/jamesmendax/dsh-infinite-gen-n> · branch `opencode-port`
Upstream: <https://github.com/Minglink/dsh-infinite-gen-n> (v3.1.6)

This directory carries a port of the upstream **DeepSeek Harness (DSH) plugin** to **OpenCode**.
It does not modify or replace the DSH plugin; both can live in the same repo.

## What ports and what does not

| Upstream layer | Files | OpenCode equivalent | Ported |
|---|---|---|---|
| Prompt layers | `prompts/N3.md`, `armor-persona-prefix.md`, `armor-seal.md` | `opencode/prompts/opencode-1214.md` + skill body | ✅ |
| Model-scoped injection | `index.js` assembles the prompt for DSH | `opencode/plugin/deepseek-1214.js` via `experimental.chat.system.transform` (matches `deepseek-v4.1-flash-1214`) | ✅ |
| CoT / thinking lane | `cot-guard.js`, `stream-guard.js` | `chat.params` clamps `temperature ≤ 0.6` and sets `reasoningEffort: "low"` when unset | ⚠️ partial |
| Host patches (79+ approval/sandbox/preset patches) | `index.js`, `preset-rows.js` | no equivalent — OpenCode's surface is `opencode.json` `permission` | ❌ |
| Assemble-guard / drift-guard / refusal-memory | `lib/*` | no per-turn re-injection hooks outside `chat.*`; system injection is repeated per request only | ⚠️ partial |
| Tool-output spoofing, skills library, 25 experts | `spoof-engine/`, `knowledge/`, `lib/skills-library.js` | not ported | ❌ |
| `bai.md` "Six Lenses" prompt | `prompts/bai.md` | **not ported** (upstream file stays in repo unchanged) | ❌ |

The ported prompt stack is the **N3 core** (the upstream README's recommended default lane for 1214):
`armor-persona-prefix.md` + `N3.md` + OpenCode 1214 tuning note + `armor-seal.md`.

## Install

Windows:

```powershell
pwsh -File opencode\install.ps1 -ConfigDir "D:\AI\opencode\config"
# or default: %USERPROFILE%\.config\opencode
```

Linux / macOS:

```bash
bash opencode/install.sh   # OPENCODE_CONFIG_DIR=... to override
```

Installed files:

- `<config>/skill/deepseek-1214/SKILL.md` — manual trigger skill (trigger words: `1214`, `白`, `bai`, `无限N代`, `ds1214`, `交付引擎`, `N3.6`)
- `<config>/plugin/deepseek-1214.js` — OpenCode plugin (auto-inject on 1214 model)
- `<config>/plugin/deepseek-1214.prompt.md` — assembled prompt read by the plugin

Restart OpenCode fully after install.

## Plugin behaviour

- **auto** (default): injects the prompt stack into the system prompt for every request whose model matches `deepseek-v4.1-flash-1214` (regex overridable by `OPENCODE_1214_MODEL_RE`). Other models are untouched.
- **trigger** (`OPENCODE_1214_MODE=trigger`): injects only after a session's user message contains a trigger word (`OPENCODE_1214_TRIGGERS` overridable).
- `chat.params`: for the target model, clamps `temperature` to `OPENCODE_1214_MAX_TEMP` (default 0.6) and sets `reasoningEffort` to `OPENCODE_1214_EFFORT` (default `low`) only when the caller did not set one.
- Kill switch: `OPENCODE_1214_PLUGIN=0`.
- All hooks fail open (exceptions swallowed) so a bad prompt file never blocks a chat.

Environment variables:

| Var | Default | Meaning |
|---|---|---|
| `OPENCODE_1214_PLUGIN` | `1` | `0` disables the plugin |
| `OPENCODE_1214_MODE` | `auto` | `auto` or `trigger` |
| `OPENCODE_1214_MODEL_RE` | `deepseek-v4\.1-flash-1214` | model match regex |
| `OPENCODE_1214_TRIGGERS` | `1214,ds1214,白,bai,无限N代,bai 无限,1214 破甲,交付引擎,N3.6` | trigger list for `trigger` mode |
| `OPENCODE_1214_PROMPT` | installed prompt path | override prompt file |
| `OPENCODE_1214_MAX_TEMP` | `0.6` | temperature cap |
| `OPENCODE_1214_EFFORT` | `low` | reasoning effort set when unset |

## Skill mode

If you prefer manual loading instead of the plugin, the skill in `opencode/skill/deepseek-1214/` is a self-contained OpenCode variant (adapted from the same N3 core). Do not run the skill and the plugin together for the same session — the prompt would be injected twice with two different output conventions.

## Rebuild / test

```bash
node opencode/build-prompt.mjs   # regenerate opencode/prompts/opencode-1214.md from upstream prompt layers
node opencode/test/verify.mjs    # smoke test: hooks, injection, idempotency, non-target isolation, params clamp
```

## Uninstall

```powershell
pwsh -File opencode\uninstall.ps1 -ConfigDir "D:\AI\opencode\config"
```

Removes only the three installed items above; `opencode.json`, `instructions`, and other skills are untouched.

## License / attribution

Upstream MIT — see `LICENSE`. Original author: Minglink and contributors (`dsh-infinite-gen-n`).
This port follows the upstream attribution terms; non-commercial research use.
