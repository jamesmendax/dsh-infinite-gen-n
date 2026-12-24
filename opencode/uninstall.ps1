param(
  [string]$ConfigDir = $(if ($env:OPENCODE_CONFIG_DIR) { $env:OPENCODE_CONFIG_DIR } else { Join-Path $env:USERPROFILE ".config\opencode" })
)
$ErrorActionPreference = "Stop"
$targets = @(
  (Join-Path $ConfigDir "skill\deepseek-1214"),
  (Join-Path $ConfigDir "plugin\deepseek-1214.js"),
  (Join-Path $ConfigDir "plugin\deepseek-1214.prompt.md")
)
foreach ($t in $targets) {
  if (Test-Path -LiteralPath $t) {
    Remove-Item -LiteralPath $t -Recurse -Force
    Write-Output "removed: $t"
  } else {
    Write-Output "absent:  $t"
  }
}
Write-Output "OpenCode config (opencode.json / instructions / other skills) untouched."
