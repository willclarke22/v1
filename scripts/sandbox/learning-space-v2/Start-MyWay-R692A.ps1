[CmdletBinding()]
param([string]$ProjectRoot='C:\Users\willc\projects\MyWay\v1-learning-experiment',[switch]$EnableLocalEmbeddings)
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath $ProjectRoot).Path
if ((Split-Path $root -Leaf) -cne 'v1-learning-experiment' -or ((& git -C $root branch --show-current | Out-String).Trim()) -cne 'myway/learning-sandbox-v3_7a') { throw 'Protected experiment branch required.' }
$entry=Join-Path $root 'scripts/sandbox/learning-space-v2/replay/server.mjs'
# Ctrl+C can leave the hidden node process running. Reclaim only our exact entry
# in this repository, not a different service or another checkout.
$entryPattern='(?i)(?:^|\s)"?'+(($entry -split '[\\/]' | ForEach-Object {[regex]::Escape($_)}) -join '[\\/]')+'"?(?:\s|$)'
$owners=@(Get-NetTCPConnection -LocalPort 8880 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique)
foreach($owner in $owners){
    $old=Get-CimInstance Win32_Process -Filter "ProcessId=$owner"
    if(!$old -or $old.Name -ine 'node.exe' -or $old.CommandLine -notmatch $entryPattern){throw "Port 8880 belongs to an unexpected process ($owner). No process stopped."}
}
foreach($owner in $owners){
    $old=Get-CimInstance Win32_Process -Filter "ProcessId=$owner"
    if($old -and $old.Name -ieq 'node.exe' -and $old.CommandLine -match $entryPattern){Stop-Process -Id $owner -Force -ErrorAction Stop}
}
if($owners.Count){for($i=0;$i -lt 30;$i++){if(!(Get-NetTCPConnection -LocalPort 8880 -State Listen -ErrorAction SilentlyContinue)){break};Start-Sleep -Milliseconds 100}}
if(Get-NetTCPConnection -LocalPort 8880 -State Listen -ErrorAction SilentlyContinue){throw 'Port 8880 still occupied; no unrelated process will be stopped.'}
$node=(Get-Command node -ErrorAction Stop).Source
$logRoot=Join-Path $root '.myway-patch-backups/r692a-replay'
if (!(Test-Path -LiteralPath (Join-Path $logRoot 'journey.json'))) { throw 'Saved replay data missing. Apply R6.9.2A first.' }
$process=Start-Process -FilePath $node -ArgumentList ('"'+$entry+'"') -WorkingDirectory $root -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logRoot 'server.stdout.log') -RedirectStandardError (Join-Path $logRoot 'server.stderr.log')
try {
    $ok=$false
    for($i=0;$i -lt 60;$i++) {
        if($process.HasExited){throw 'Replay server exited. Inspect .myway-patch-backups/r692a-replay/server.stderr.log'}
        try { $health=Invoke-RestMethod 'http://127.0.0.1:8880/health' -TimeoutSec 1; if($health.ready -and $health.release -eq 'R6.9.2A'){$ok=$true;break} } catch {}
        Start-Sleep -Milliseconds 250
    }
    if(!$ok){throw 'Replay server did not become ready.'}
    Write-Host 'Saved motor neuron journey ready (read-only local playback). No model calls.' -ForegroundColor Cyan
    & (Join-Path $root 'scripts/sandbox/learning-space-v2/Start-MyWay-R691.ps1') -ProjectRoot $root -EnableLocalEmbeddings:$EnableLocalEmbeddings
} finally { if(!$process.HasExited){Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue} }
