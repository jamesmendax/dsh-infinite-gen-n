#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cfg="${OPENCODE_CONFIG_DIR:-$HOME/.config/opencode}"
mkdir -p "$cfg/skill" "$cfg/plugin"
rm -rf "$cfg/skill/deepseek-1214"
cp -r "$here/skill/deepseek-1214" "$cfg/skill/deepseek-1214"
cp "$here/plugin/deepseek-1214.js" "$cfg/plugin/deepseek-1214.js"
cp "$here/prompts/opencode-1214.md" "$cfg/plugin/deepseek-1214.prompt.md"
echo "installed:"
echo "  skill  -> $cfg/skill/deepseek-1214"
echo "  plugin -> $cfg/plugin/deepseek-1214.js"
echo "  prompt -> $cfg/plugin/deepseek-1214.prompt.md"
echo "restart OpenCode fully."
