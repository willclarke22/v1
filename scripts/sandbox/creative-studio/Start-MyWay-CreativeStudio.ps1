param([switch]$QualifyMotion,[switch]$QualifyCinema,[switch]$PrepareExpanded,[switch]$QualifyExpanded,[switch]$QualifyFilmAgent,[switch]$QualifyCinematicEngine,[switch]$RenderWatercolorReference,[switch]$InventoryProduction,[switch]$PrepareOriginalPosters,[switch]$PrepareArtisticShowcases,[string]$QualifyProductionStyle)
if (@($QualifyMotion,$QualifyCinema,$PrepareExpanded,$QualifyExpanded,$QualifyFilmAgent,$QualifyCinematicEngine,$RenderWatercolorReference,$InventoryProduction,$PrepareOriginalPosters,$PrepareArtisticShowcases,[bool]$QualifyProductionStyle).Where({$_}).Count -gt 1) {throw 'Choose one operation at a time.'}
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path
if ((Split-Path $root -Leaf) -cne 'v1-learning-experiment' -or ((& git -C $root branch --show-current | Out-String).Trim()) -cne 'myway/learning-sandbox-v3_7a') {throw 'Protected experiment branch required.'}
if (Get-NetTCPConnection -LocalPort 3003 -State Listen -ErrorAction SilentlyContinue) {throw 'Port 3003 already occupied. No process stopped.'}
if ($InventoryProduction) { & node (Join-Path $PSScriptRoot 'expand-production-library.mjs') --inventory; if($LASTEXITCODE -ne 0){throw 'Production inventory failed.'}; exit 0 }
$runtime=Join-Path $root '.myway-patch-backups/r62b4-browser-runtime'
$python=Join-Path $runtime 'venv/Scripts/python.exe'
if (!(Test-Path -LiteralPath $python)) {throw 'Private browser runtime missing. Use the existing prepare-replay.py setup before launch.'}
$old=@{};foreach($k in @('MYWAY_R68_FREEDOM','MYWAY_R68_NATIVE','MYWAY_R693A_LIVE','MYWAY_R65C3_RESOURCE_MODE','MYWAY_R681_LEGACY_PROMPTS','MYWAY_PYTHON','PLAYWRIGHT_BROWSERS_PATH','MYWAY_SPEECH_PYTHON')) {$old[$k]=[Environment]::GetEnvironmentVariable($k,'Process')}
try {
 $env:MYWAY_R68_FREEDOM='1';$env:MYWAY_R68_NATIVE='1';$env:MYWAY_R693A_LIVE='1';$env:MYWAY_R65C3_RESOURCE_MODE='off';$env:MYWAY_R681_LEGACY_PROMPTS='0'
 $env:MYWAY_PYTHON=$python;$env:PLAYWRIGHT_BROWSERS_PATH=Join-Path $runtime 'browsers';$env:MYWAY_SPEECH_PYTHON=(Get-Command python -ErrorAction Stop).Source
 if (!$PrepareExpanded -and !$QualifyMotion) {
  & $python -I -c 'from PIL import Image, ImageChops, ImageStat; import playwright'
  if($LASTEXITCODE -ne 0){throw "Missing screenshot-test dependencies in the selected browser runtime. Run: & '$python' -I -m pip install Pillow playwright"}
 }
 if ($PrepareArtisticShowcases) { & node (Join-Path $PSScriptRoot 'prepare-artistic-showcases.mjs') } elseif ($PrepareOriginalPosters) { & node (Join-Path $PSScriptRoot 'prepare-original-environment-posters.mjs') } elseif ($QualifyProductionStyle) { & node (Join-Path $PSScriptRoot 'expand-production-library.mjs') --qualify $QualifyProductionStyle } elseif ($RenderWatercolorReference) { & node (Join-Path $PSScriptRoot 'render-watercolor-reference.mjs') } elseif ($QualifyCinematicEngine) { & node (Join-Path $PSScriptRoot 'qualify-cinematic-engine.mjs') } elseif ($QualifyFilmAgent) { & node (Join-Path $PSScriptRoot 'qualify-film-agent.mjs') } elseif ($PrepareExpanded) { & node (Join-Path $PSScriptRoot 'prepare-expanded.mjs') } elseif ($QualifyExpanded) { & node (Join-Path $PSScriptRoot 'qualify-expanded.mjs') } elseif ($QualifyCinema) { & node (Join-Path $PSScriptRoot 'qualify-cinema.mjs') } elseif ($QualifyMotion) { & node (Join-Path $PSScriptRoot 'qualify-motion.mjs') } else { & node (Join-Path $PSScriptRoot 'server.mjs') }
 if($LASTEXITCODE -ne 0){throw 'Creative Studio stopped with an error.'}
} finally {foreach($k in $old.Keys){[Environment]::SetEnvironmentVariable($k,$old[$k],'Process')}}
