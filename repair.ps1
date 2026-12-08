$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path $here '_common.ps1')
$app = if ($env:AGY_APP_PATH) { $env:AGY_APP_PATH } else { Join-Path $env:LOCALAPPDATA 'Programs\antigravity' }
$target = Join-Path $app 'agy-layout'

try {
  $node = Find-Node
  if (-not $node) { throw 'node.exe not found.' }
  Sync-Plugin -Source $here -Target $target
  Set-Location $target
  Write-Host 'Checking patch status...'
  $statusText = (& $node "$target\patch.js" status) -join "`n"
  $patched = ($statusText -match '"preloadPatched":\s*true') -and ($statusText -match '"sandboxOff":\s*true')
  if ($patched) {
    Write-Host 'Plugin files synced. Restart Antigravity to apply.' -ForegroundColor Green
  }
  else {
    Write-Host 'Repairing Antigravity Agent Layout...'
    & $node "$target\patch.js" repair
    if ($LASTEXITCODE -ne 0) { throw "patch.js exit code: $LASTEXITCODE" }
    Write-Host 'Repair complete.' -ForegroundColor Green
  }
}
catch {
  Write-Host ''
  Write-Host 'Repair failed:' -ForegroundColor Red
  Write-Host $_.Exception.Message -ForegroundColor Red
}
Read-Host 'Press Enter to exit'
