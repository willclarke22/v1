[CmdletBinding()]
param([string]$ProjectRoot='C:\Users\willc\projects\MyWay\v1-learning-experiment',[switch]$EnableLocalEmbeddings,[switch]$Live,[switch]$PrepareReplay,[switch]$Cinematic)
if($Cinematic -and $env:MYWAY_R694B13_LEGACY_CREATOR -eq "1"){throw "Cinematic mode requires the unified creator. Clear MYWAY_R694B13_LEGACY_CREATOR first."}
if($Cinematic -and !$Live){throw "-Cinematic requires -Live; use the offline qualification command for zero-cost testing."}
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
if (!(Test-Path -LiteralPath $logRoot)) { New-Item -ItemType Directory -Path $logRoot | Out-Null }
if (!$Live -and !(Test-Path -LiteralPath (Join-Path $logRoot 'journey.json'))) { throw 'Saved replay data missing. Apply R6.9.2A first.' }
$oldLive=$env:MYWAY_R693A_LIVE; $oldFreedom=$env:MYWAY_R68_FREEDOM; $oldNative=$env:MYWAY_R68_NATIVE; $oldPrompt=$env:MYWAY_R681_LEGACY_PROMPTS; $oldResources=$env:MYWAY_R65C3_RESOURCE_MODE; $oldSpeech=$env:MYWAY_SPEECH_PYTHON
$oldReplayPython=$env:MYWAY_PYTHON; $oldBrowserPath=$env:PLAYWRIGHT_BROWSERS_PATH
$cinematicKeys=@('MYWAY_R698B3_ARTISTIC','MYWAY_R698B4_EVIDENCE','MYWAY_R698B5_CONTINUITY','MYWAY_R698B6_EXPLICIT_ONLY')
$oldCinematic=@{}; foreach($key in $cinematicKeys){$oldCinematic[$key]=[Environment]::GetEnvironmentVariable($key,'Process')}
$embedding=$null; $process=$null; $serverJob=$null
try {
    # Own only children started by this invocation. Windows closes this non-inherited
    # job handle even when the dedicated PowerShell host exits without running finally.
    if (-not ('MyWayLocalServerJob' -as [type])) { Add-Type -Path (Join-Path $PSScriptRoot 'MyWayLocalServerJob.cs') }
    $serverJob=New-Object MyWayLocalServerJob
    if ($Live) {
        $support=Join-Path $root '.myway-patch-backups\conversation-r698c63533'
        [IO.Directory]::CreateDirectory($support) | Out-Null
        [IO.Directory]::CreateDirectory((Join-Path $root '.myway-patch-backups/conversation-r698c6353')) | Out-Null
        $supervisor=Join-Path $root 'scripts/sandbox/learning-space-v2/conversation-first/voice-supervisor.mjs'
        $voiceOut=Join-Path $support 'voice.stdout.log'
        $voiceErr=Join-Path $support 'voice.stderr.log'
        $nonce=[Guid]::NewGuid().ToString('N')
        $signal=Join-Path $support ($nonce+'.start')
        $voiceJob=Start-Process -FilePath $node -ArgumentList ('"'+$supervisor+'" '+$nonce) -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput $voiceOut -RedirectStandardError $voiceErr
        $serverJob.Add($voiceJob)
        [IO.File]::WriteAllText($signal,'ready')
        $voiceReady=$false
        for($attempt=0;$attempt -lt 75;$attempt++){
            if($voiceJob.HasExited){break}
            try {
                $h=Invoke-RestMethod -Uri 'http://127.0.0.1:3006/health' -TimeoutSec 2
                if($h.release -ceq '635.3.2'){
                    $v=Invoke-RestMethod -Uri 'http://127.0.0.1:3006/cf/init' -Headers @{Origin='http://127.0.0.1:3001'} -TimeoutSec 8
                    if($v.release -ceq '635.3.2' -and $v.token -and $v.voices.off){$voiceReady=$true;break}
                }
            } catch {}
            Start-Sleep -Milliseconds 300
        }
        if(!$voiceReady){
            if(Test-Path -LiteralPath $voiceErr){Get-Content -LiteralPath $voiceErr -Tail 8}
            throw "Conversation First did not start. Check $voiceErr and $voiceOut"
        }
        Write-Host 'PASS Conversation First and local narration ready on 3006.' -ForegroundColor Cyan
        $v=$null
    }
    $env:MYWAY_R693A_LIVE='0'
    if($Live){
        if($Cinematic){
            foreach($key in $cinematicKeys){[Environment]::SetEnvironmentVariable($key,'1','Process')}
            Write-Host 'Cinematic learning enabled. Explicit messages/follow-ups incur paid A/B and discovery calls; automatic legacy continuations are off for this launch.' -ForegroundColor Cyan
        }
        $env:MYWAY_R693A_LIVE='1' ; $env:MYWAY_R68_FREEDOM='1'; $env:MYWAY_R68_NATIVE='1'; $env:MYWAY_R681_LEGACY_PROMPTS='0'; $env:MYWAY_R65C3_RESOURCE_MODE='off'
        $python=(Get-Command python -ErrorAction Stop).Source; $env:MYWAY_SPEECH_PYTHON=$python
        if(!(Get-NetTCPConnection -LocalPort 8001 -State Listen -ErrorAction SilentlyContinue)){
            $embedding=Start-Process -FilePath $python -ArgumentList @('-m','uvicorn','services.embeddings.app:app','--host','127.0.0.1','--port','8001') -WorkingDirectory $root -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logRoot 'embeddings.stdout.log') -RedirectStandardError (Join-Path $logRoot 'embeddings.stderr.log')
            $serverJob.Add($embedding)
        }
        Write-Host 'Live local research enabled. No session spending cap. Messages and requested/automatic continuations can incur API charges.' -ForegroundColor Cyan
    }
    $runtime=Join-Path $root '.myway-patch-backups/r62b4-browser-runtime'
    if($PrepareReplay){
        & python (Join-Path $root 'scripts/sandbox/learning-intelligence/r681/prepare-replay.py')
        if($LASTEXITCODE -ne 0){throw 'Private replay setup failed. See output above.'}
    }
    $replayPython=Join-Path $runtime 'venv/Scripts/python.exe'
    if(Test-Path -LiteralPath $replayPython -PathType Leaf){
        $env:MYWAY_PYTHON=$replayPython; $env:PLAYWRIGHT_BROWSERS_PATH=Join-Path $runtime 'browsers'
        Write-Host 'Using private MyWay browser replay environment.' -ForegroundColor Cyan
    }else{Write-Warning 'Private replay environment not found. Relaunch with -PrepareReplay to enable offline recording.'}
    $process=Start-Process -FilePath $node -ArgumentList ('"'+$entry+'"') -WorkingDirectory $root -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logRoot 'server.stdout.log') -RedirectStandardError (Join-Path $logRoot 'server.stderr.log')
    $serverJob.Add($process)
    $ok=$false
    for($i=0;$i -lt 60;$i++) {
        if($process.HasExited){throw 'Replay server exited. Inspect .myway-patch-backups/r692a-replay/server.stderr.log'}
        try { $health=Invoke-RestMethod 'http://127.0.0.1:8880/health' -TimeoutSec 1; if($health.ready -and $health.release -eq 'R6.9.2A'){$ok=$true;break} } catch {}
        Start-Sleep -Milliseconds 250
    }
    if(!$ok){throw 'Replay server did not become ready.'}
    if($Live){if($env:MYWAY_R698B6_EXPLICIT_ONLY -eq '1'){Write-Host 'Learning Space ready. Automatic legacy continuations are disabled; sending messages or requesting follow-ups incurs API charges.' -ForegroundColor Cyan}else{Write-Host 'Learning Space ready. Eligible saved automatic continuations may initiate paid work at startup.' -ForegroundColor Cyan}}else{Write-Host 'Learning Space ready in saved replay mode.' -ForegroundColor Cyan}
    & (Join-Path $root 'scripts/sandbox/learning-space-v2/Start-MyWay-R691.ps1') -ProjectRoot $root -EnableLocalEmbeddings:$EnableLocalEmbeddings
} finally {
    # Closing the job also terminates descendants, not just the top-level child.
    if($serverJob){$serverJob.Dispose()}
    # Fallback for a newly started process if assignment failed before it joined the job.
    if($process -and !$process.HasExited){Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue}
    if($embedding -and !$embedding.HasExited){Stop-Process -Id $embedding.Id -Force -ErrorAction SilentlyContinue}
    $env:MYWAY_R693A_LIVE=$oldLive; $env:MYWAY_R68_FREEDOM=$oldFreedom; $env:MYWAY_R68_NATIVE=$oldNative; $env:MYWAY_R681_LEGACY_PROMPTS=$oldPrompt; $env:MYWAY_R65C3_RESOURCE_MODE=$oldResources; $env:MYWAY_SPEECH_PYTHON=$oldSpeech
    foreach($key in $cinematicKeys){[Environment]::SetEnvironmentVariable($key,$oldCinematic[$key],'Process')}
    $env:MYWAY_PYTHON=$oldReplayPython; $env:PLAYWRIGHT_BROWSERS_PATH=$oldBrowserPath
}
