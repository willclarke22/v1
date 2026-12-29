[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../../..')).Path
if ((Split-Path $root -Leaf) -cne 'v1-learning-experiment' -or ((& git -C $root branch --show-current | Out-String).Trim()) -cne 'myway/learning-sandbox-v3_7a') { throw 'Protected experiment branch required.' }
$node=(Get-Command node.exe -CommandType Application -ErrorAction Stop).Source
$null=Get-Command pnpm -ErrorAction Stop
foreach($port in @(3001,3006)){
    if(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue){
        throw "Port $port is in use. Close the previous session first. No process stopped."
    }
}
$logRoot=Join-Path $root '.myway-patch-backups/conversation-r698c63533'
[IO.Directory]::CreateDirectory($logRoot) | Out-Null
$embedding=$null
$voiceJob=$null
$serverJob=$null
$signal=$null
$oldSpeech=$env:MYWAY_SPEECH_PYTHON
$oldLive=$env:MYWAY_R693A_LIVE
$oldExplicit=$env:MYWAY_R698B6_EXPLICIT_ONLY
$oldReplayPython=$env:MYWAY_PYTHON; $oldBrowserPath=$env:PLAYWRIGHT_BROWSERS_PATH
Push-Location -LiteralPath $root
try {
    & $node (Join-Path $PSScriptRoot 'launcher1055-test.mjs')
    if($LASTEXITCODE -ne 0){throw 'Standalone launcher checks failed.'}
    $env:MYWAY_R693A_LIVE='0'
    $env:MYWAY_R698B6_EXPLICIT_ONLY='1'
    # Own only children started by this invocation. Windows closes this non-inherited
    # job handle even when the dedicated PowerShell host exits without running finally.
    if (-not ('MyWayLocalServerJob' -as [type])) { Add-Type -Path (Join-Path $PSScriptRoot 'MyWayLocalServerJob.cs') }
    $serverJob=New-Object MyWayLocalServerJob
        $python=(Get-Command python -ErrorAction Stop).Source; $env:MYWAY_SPEECH_PYTHON=$python
        if(!(Get-NetTCPConnection -LocalPort 8001 -State Listen -ErrorAction SilentlyContinue)){
            $embedding=Start-Process -FilePath $python -ArgumentList @('-m','uvicorn','services.embeddings.app:app','--host','127.0.0.1','--port','8001') -WorkingDirectory $root -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logRoot 'embeddings.stdout.log') -RedirectStandardError (Join-Path $logRoot 'embeddings.stderr.log')
            $serverJob.Add($embedding)
        }

    $warm=$false
    for($i=0;$i -lt 60;$i++){
        if($embedding -and $embedding.HasExited){break}
        try {
            $health=Invoke-RestMethod -Uri 'http://127.0.0.1:8001/health' -TimeoutSec 2 -MaximumRedirection 0
            if($health.ok -and $health.model -ceq 'sentence-transformers/all-MiniLM-L6-v2'){
                $warm=$true
                break
            }
            throw 'Incorrect embedding model.'
        } catch {
            if(!$embedding){throw 'Existing port 8001 did not return the expected MiniLM health response. Left untouched.'}
        }
        Start-Sleep -Milliseconds 500
    }
    if(!$warm){throw "MiniLM unavailable. Check $logRoot/embeddings.stderr.log"}
    Write-Host 'PASS Local MiniLM ready on 8001.'
    $runtime=Join-Path $root '.myway-patch-backups/r62b4-browser-runtime'
    $replayPython=Join-Path $runtime 'venv/Scripts/python.exe'
    if(Test-Path -LiteralPath $replayPython -PathType Leaf){
        $env:MYWAY_PYTHON=$replayPython; $env:PLAYWRIGHT_BROWSERS_PATH=Join-Path $runtime 'browsers'
        Write-Host 'Using private MyWay browser replay environment.' -ForegroundColor Cyan
    }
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
    Write-Host 'Conversation First standalone. Messages and follow-ups can incur paid model calls including A1 and A2. No session spending cap.' -ForegroundColor Yellow
    & (Join-Path $PSScriptRoot 'Start-MyWay-R691.ps1') -ProjectRoot $root -EnableLocalEmbeddings
} finally {
    if($serverJob){$serverJob.Dispose()}
    foreach($child in @($embedding,$voiceJob)){
        if($child -and !$child.HasExited){try{$child.Kill()}catch{}}
    }
    if($signal){Remove-Item -LiteralPath $signal -Force -ErrorAction SilentlyContinue}
    $env:MYWAY_SPEECH_PYTHON=$oldSpeech
    $env:MYWAY_PYTHON=$oldReplayPython
    $env:PLAYWRIGHT_BROWSERS_PATH=$oldBrowserPath
    $env:MYWAY_R693A_LIVE=$oldLive
    $env:MYWAY_R698B6_EXPLICIT_ONLY=$oldExplicit
    Pop-Location
}
