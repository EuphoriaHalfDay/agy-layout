$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $here '_common.ps1')
$app = if ($env:AGY_APP_PATH) { $env:AGY_APP_PATH } else { Join-Path $env:LOCALAPPDATA 'Programs\antigravity' }
$target = Join-Path $app 'agy-layout'

try {
  $node = Find-Node
  if (-not $node) { throw 'node.exe not found.' }
  $patch = Join-Path $target 'patch.js'
  if (-not (Test-Path $patch)) { $patch = Join-Path $here 'patch.js' }
  Write-Host 'Uninstalling Antigravity Agent Layout...'
  & $node $patch uninstall
  if ($LASTEXITCODE -ne 0) { throw "patch.js exit code: $LASTEXITCODE" }
  Write-Host 'Uninstall complete.' -ForegroundColor Green
}
catch {
  Write-Host ''
  Write-Host 'Uninstall failed:' -ForegroundColor Red
  Write-Host $_.Exception.Message -ForegroundColor Red
}
Read-Host 'Press Enter to exit'
