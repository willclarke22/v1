[CmdletBinding()]
param([switch]$ConfirmReset)
$ErrorActionPreference='Stop'
if(!$ConfirmReset){throw 'Use -ConfirmReset to archive the entire current live journey and start fresh.'}
$root=(Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path
if((Split-Path $root -Leaf) -cne 'v1-learning-experiment'){throw 'Protected MyWay repository required.'}
$listeners=Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -in 8880,8879,3001 }
if($listeners){throw 'Stop MyWay Learning Space / workbench / Next servers first (ports 8880, 8879, 3001). No processes killed or data moved.'}
& node (Join-Path $PSScriptRoot 'reset-live-journey.mjs') --confirm-reset
if($LASTEXITCODE -ne 0){throw 'Clean start refused. Inspect output above.'}
