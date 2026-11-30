[CmdletBinding()]
param([string]$ProjectRoot='C:\Users\willc\projects\MyWay\v1-learning-experiment',[int]$Port=8879,[switch]$Offline,[switch]$AllowPendingAnatomy,[switch]$ProceduralOnly)
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath $ProjectRoot).Path
$branch=(& git -C $root branch --show-current).Trim()
if($LASTEXITCODE -ne 0 -or $branch -ne 'myway/learning-sandbox-v3_7a'){throw 'Protected research branch required.'}
$entry=Join-Path $root 'scripts/sandbox/learning-intelligence/r65c32/launch.py'
$argsList=@($entry,'--port',"$Port")
if($Offline){$argsList+='--offline'}
if($AllowPendingAnatomy -and $ProceduralOnly){throw 'Choose resource-assisted research or procedural only.'}
$oldResourceMode=$env:MYWAY_R65C3_RESOURCE_MODE
$env:MYWAY_R65C3_RESOURCE_MODE='approved'
if($AllowPendingAnatomy){$env:MYWAY_R65C3_RESOURCE_MODE='research';Write-Host 'Explicit local research consent: pending anatomical GLBs stay local; shortlisted descriptions, geometry metadata and attribution may be sent to Model X. No promotion or cloud writes.'}
if($ProceduralOnly){$env:MYWAY_R65C3_RESOURCE_MODE='off'}
Push-Location -LiteralPath $root
try {
    & python @argsList
    if($LASTEXITCODE -ne 0){throw 'Learning Lab stopped; inspect the message above.'}
} finally { Pop-Location; $env:MYWAY_R65C3_RESOURCE_MODE=$oldResourceMode }
