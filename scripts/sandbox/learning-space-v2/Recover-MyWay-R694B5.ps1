[CmdletBinding()]
param([switch]$ConfirmStopped)
$ErrorActionPreference='Stop'
if(-not $ConfirmStopped){throw 'Stop MyWay first, then supply -ConfirmStopped.'}
$listeners=Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -in 8880,8879,3001 }
if($listeners){throw 'Stop MyWay servers first. No processes were killed.'}
& node (Join-Path $PSScriptRoot 'recover-narration-lock.mjs') --confirm-stopped
if($LASTEXITCODE -ne 0){throw 'Recovery refused; preserve the pending file and inspect output.'}
