[CmdletBinding()]
param([switch]$PrepareKokoro,[switch]$Smoke,[string]$PythonExe,[ValidateRange(1024,65535)][int]$Port=3004)
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$branch=(& git -C $root branch --show-current)
if ($LASTEXITCODE -ne 0 -or $branch -ne 'myway/learning-sandbox-v3_7a') {throw 'Protected experiment branch required.'}
$cache=Join-Path $root '.myway-patch-backups\voice-lab-v1'
# Refuse redirected directories; setup does not touch existing environments or caches.
foreach ($p in @((Join-Path $root '.myway-patch-backups'),$cache)) {
    if ((Test-Path -LiteralPath $p) -and ((Get-Item -LiteralPath $p -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) {throw "Linked directory refused: $p"}
}
$venv=Join-Path $cache 'venv'
$python=Join-Path $venv 'Scripts\python.exe'
if ($PrepareKokoro) {
    foreach ($activePort in @($Port,3001,3003,8880)) {
        if (Get-NetTCPConnection -LocalPort $activePort -State Listen -ErrorAction SilentlyContinue) {throw "Stop MyWay application on port $activePort before changing Kokoro assets."}
    }
    New-Item -ItemType Directory -Path $cache -Force | Out-Null
    if (!(Test-Path -LiteralPath $python)) {
        if ($PythonExe) {& $PythonExe -m venv $venv}
        else {
            if (!(Get-Command py -ErrorAction SilentlyContinue)) {throw 'Python launcher not found. Install 64-bit Python 3.12 or pass -PythonExe.'}
            $chosen=$null
            foreach ($version in @('-3.12','-3.11','-3.13','-3.10')) {
                $previousPreference=$ErrorActionPreference
                try {
                    $ErrorActionPreference='Continue'
                    & py $version -c 'import sys; print(sys.version)' 2>$null
                    if ($LASTEXITCODE -eq 0) {$chosen=$version;break}
                } finally {$ErrorActionPreference=$previousPreference}
            }
            if (!$chosen) {throw 'Install 64-bit Python 3.12, or supply -PythonExe with a supported Python 3.10–3.13 executable.'}
            & py $chosen -m venv $venv
        }
        if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $python)) {throw 'Voice Lab venv creation failed.'}
    }
    & $python -m pip --isolated install --index-url https://pypi.org/simple 'kokoro-onnx==0.6.1' soundfile
    if ($LASTEXITCODE -ne 0) {throw 'Dependency installation failed.'}
    & $python -m pip check
    if ($LASTEXITCODE -ne 0) {throw 'Dependency consistency check failed.'}
    $release='https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1'
    $hashes=@{}
    foreach ($name in @('kokoro-v1.0.onnx','voices-v1.0.bin')) {
        $file=Join-Path $cache $name
        $manifest=Join-Path $cache 'assets.json'
        $reuse=$false
        if ((Test-Path -LiteralPath $file) -and (Test-Path -LiteralPath $manifest)) {
            $old=Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json
            $oldHash=$old.sha256.PSObject.Properties[$name]
            $reuse=($oldHash -and $oldHash.Value -eq (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant())
        }
        if (!$reuse) {
            $temp=$file+'.'+[guid]::NewGuid().ToString('N')+'.part'
            try {
                & curl.exe --fail --location --proto '=https' --proto-redir '=https' --output $temp "$release/$name"
                if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $temp)) {throw "Download failed: $name"}
                if ((Get-Item -LiteralPath $temp).Length -lt 1000000) {throw "Unexpected model file size: $name"}
                Move-Item -LiteralPath $temp -Destination $file -Force
            } finally {if (Test-Path -LiteralPath $temp) {Remove-Item -LiteralPath $temp -Force}}
        }
        $hashes[$name]=(Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()
    }
    @{release=$release;sha256=$hashes;package='kokoro-onnx==0.6.1'} | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $cache 'assets.json') -Encoding UTF8
    & $python -m pip freeze | Set-Content -LiteralPath (Join-Path $cache 'packages.txt') -Encoding UTF8
    & $python -B (Join-Path $PSScriptRoot 'selftest.py')
    if ($LASTEXITCODE -ne 0) {throw 'Offline Voice Lab fixture test failed.'}
    & $python -B (Join-Path $PSScriptRoot 'voice_lab.py') --cache $cache --smoke
    if ($LASTEXITCODE -ne 0) {throw 'Real local Kokoro smoke test failed. Do not promote to production.'}
    Write-Host 'PASS local Kokoro smoke test. Paid API calls: 0. Run again without -PrepareKokoro to audition.'
    return
}
if (!(Test-Path -LiteralPath $python)) {throw 'Voice Lab not prepared. Run with -PrepareKokoro first.'}
$argsList=@('-B',(Join-Path $PSScriptRoot 'voice_lab.py'),'--cache',$cache,'--port',"$Port")
if ($Smoke) {$argsList+='--smoke'}
& $python @argsList
if ($LASTEXITCODE -ne 0) {throw 'Voice Lab exited with an error.'}
