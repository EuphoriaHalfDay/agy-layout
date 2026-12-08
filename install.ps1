$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $here '_common.ps1')
$app = if ($env:AGY_APP_PATH) { $env:AGY_APP_PATH } else { Join-Path $env:LOCALAPPDATA 'Programs\antigravity' }
$target = Join-Path $app 'agy-layout'

try {
  if (-not (Test-Path (Join-Path $app 'resources\app.asar'))) {
    throw "Antigravity not found: $app"
  }
  $node = Find-Node
  if (-not $node) {
    throw 'node.exe not found. Install Node.js or add it to PATH.'
  }
  Write-Host "Node: $node"
  Sync-Plugin -Source $here -Target $target
  Set-Location $target
  Write-Host 'Installing Antigravity Agent Layout...'
  & $node "$target\patch.js" install
  if ($LASTEXITCODE -ne 0) {
    throw "patch.js exit code: $LASTEXITCODE"
  }
  Write-Host 'Install complete.' -ForegroundColor Green
}
catch {
  Write-Host ''
  Write-Host 'Install failed:' -ForegroundColor Red
  Write-Host $_.Exception.Message -ForegroundColor Red
  Write-Host 'Send install-log.txt to the developer.' -ForegroundColor Yellow
}
Read-Host 'Press Enter to exit'
