$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $here '_common.ps1')
$app = if ($env:AGY_APP_PATH) { $env:AGY_APP_PATH } else { Join-Path $env:LOCALAPPDATA 'Programs\antigravity' }
$target = Join-Path $app 'agy-layout'
$patch = Join-Path $target 'patch.js'
if (-not (Test-Path $patch)) { $patch = Join-Path $here 'patch.js' }

try {
  $node = Find-Node
  if (-not $node) { throw 'node.exe not found. Install Node.js or add it to PATH.' }
  & $node $patch status
}
catch {
  Write-Host ''
  Write-Host 'Status check failed:' -ForegroundColor Red
  Write-Host $_.Exception.Message -ForegroundColor Red
}
Read-Host 'Press Enter to exit'
