param(
  [string]$ConfigDir = $(if ($env:OPENCODE_CONFIG_DIR) { $env:OPENCODE_CONFIG_DIR } else { Join-Path $env:USERPROFILE ".config\opencode" })
)
$ErrorActionPreference = "Stop"
$src = Split-Path -Parent $MyInvocation.MyCommand.Path
$skillSrc = Join-Path $src "skill\deepseek-1214"
$pluginSrc = Join-Path $src "plugin\deepseek-1214.js"
$promptSrc = Join-Path $src "prompts\opencode-1214.md"

foreach ($p in $skillSrc, $pluginSrc, $promptSrc) {
  if (-not (Test-Path $p)) { throw "missing source: $p" }
}

New-Item -ItemType Directory -Path (Join-Path $ConfigDir "skill"), (Join-Path $ConfigDir "plugin") -Force | Out-Null
$skillDst = Join-Path $ConfigDir "skill\deepseek-1214"
$pluginDst = Join-Path $ConfigDir "plugin\deepseek-1214.js"
$promptDst = Join-Path $ConfigDir "plugin\deepseek-1214.prompt.md"

Copy-Item $skillSrc $skillDst -Recurse -Force
Copy-Item $pluginSrc $pluginDst -Force
Copy-Item $promptSrc $promptDst -Force

Write-Output "installed:"
Write-Output "  skill  -> $skillDst"
Write-Output "  plugin -> $pluginDst"
Write-Output "  prompt -> $promptDst"
Write-Output "restart OpenCode fully, then check: skill list shows deepseek-1214; plugin loads from plugin/."
