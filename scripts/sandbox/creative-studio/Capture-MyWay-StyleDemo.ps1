param([Parameter(Mandatory=$true)][ValidatePattern('^[a-z0-9][a-z0-9-]{0,79}$')][string]$Style,[switch]$Preview)
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path
if ((Split-Path $root -Leaf) -cne 'v1-learning-experiment' -or ((& git -C $root branch --show-current | Out-String).Trim()) -cne 'myway/learning-sandbox-v3_7a') {throw 'Protected experiment branch required.'}
$runtime=Join-Path $root '.myway-patch-backups/r62b4-browser-runtime'
$python=Join-Path $runtime 'venv/Scripts/python.exe'
if(!(Test-Path -LiteralPath $python)){throw 'Existing private Playwright environment required.'}
& $python -I -c 'import playwright; import PIL'
if($LASTEXITCODE -ne 0){throw 'Install Pillow and Playwright into the existing private browser environment.'}
$argsList=@((Join-Path $PSScriptRoot 'capture-style.mjs'),$Style)
if($Preview){$argsList+='--preview'}
& node @argsList
if($LASTEXITCODE -ne 0){throw 'Style capture failed; inspect terminal and saved report. No automatic retry.'}
