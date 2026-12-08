# Shared helpers for the install / repair / uninstall / status scripts.

# Locate node.exe: PATH first, then the usual installation folders.
function Find-Node {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd -and $cmd.Source) { return $cmd.Source }
  $candidates = @(
    'C:\Program Files\nodejs\node.exe',
    'C:\Program Files (x86)\nodejs\node.exe'
  )
  if ($env:LOCALAPPDATA) {
    $candidates += (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe')
  }
  if ($env:ProgramFiles) {
    $candidates += (Join-Path $env:ProgramFiles 'nodejs\node.exe')
  }
  foreach ($p in $candidates) {
    if ($p -and (Test-Path $p)) { return $p }
  }
  return $null
}

# Copy the plugin into the Antigravity folder when running from another location.
# Runtime output (logs, state, backups) and dev folders are not copied.
function Sync-Plugin {
  param([string]$Source, [string]$Target)
  $sourceNorm = [IO.Path]::GetFullPath($Source).TrimEnd([char]92)
  $targetNorm = [IO.Path]::GetFullPath($Target).TrimEnd([char]92)
  if ($sourceNorm -eq $targetNorm) { return }
  Write-Host "Deploying plugin to $Target ..."
  New-Item -ItemType Directory -Force $Target | Out-Null
  $excludeDirs = @('backup', 'dist', '.git')
  $excludeFiles = @('state.json')
  Get-ChildItem -LiteralPath $Source -Force | Where-Object {
    if ($excludeFiles -contains $_.Name) { return $false }
    if ($_.PSIsContainer -and ($excludeDirs -contains $_.Name)) { return $false }
    if (-not $_.PSIsContainer -and $_.Name -like '*.log') { return $false }
    if (-not $_.PSIsContainer -and $_.Name -like '*-log.txt') { return $false }
    return $true
  } | ForEach-Object {
    Copy-Item -LiteralPath $_.FullName -Destination $Target -Recurse -Force
  }
}
