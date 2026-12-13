param([string]$ReviewedManifest)
$ErrorActionPreference = 'Stop'
if (!(Get-Command git -ErrorAction SilentlyContinue) -or !(Get-Command node -ErrorAction SilentlyContinue)) { throw 'Git and Node.js are required.' }
$script = Join-Path $PSScriptRoot 'cinematic-foundation.mjs'
if ($ReviewedManifest) { & node $script '--stage-reviewed' (Resolve-Path -LiteralPath $ReviewedManifest).Path }
else { & node $script }
if ($LASTEXITCODE -ne 0) { throw 'Cinematic Foundation audit/staging stopped. Read the diagnostic; no upstream scripts were executed.' }
