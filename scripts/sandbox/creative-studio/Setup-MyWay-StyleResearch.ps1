param([ValidatePattern('^[a-fA-F0-9]{40}$')][string]$Commit)
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path
if ((Split-Path $root -Leaf) -cne 'v1-learning-experiment' -or ((& git -C $root branch --show-current | Out-String).Trim()) -cne 'myway/learning-sandbox-v3_7a') {throw 'Protected experiment branch required.'}
$private=Join-Path $root '.myway-patch-backups'
$checkout=Join-Path $private 'lemo-opuscar-research'
$store=Join-Path $private 'cinematic-style-lab-v1'
foreach($p in @($private,$checkout,$store)){if(Test-Path -LiteralPath $p){if((Get-Item -LiteralPath $p -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){throw "Linked research path refused: $p"}}}
if (!(Test-Path -LiteralPath $checkout)) {
 & git clone --depth 1 --no-tags -- https://github.com/lemomo-ai/lemo-opuscar.git $checkout
 if ($LASTEXITCODE -ne 0) {throw 'Reference clone failed. Inspect the directory before retrying.'}
}
$origin=(& git -C $checkout remote get-url origin | Out-String).Trim()
if($LASTEXITCODE -ne 0 -or $origin -cne 'https://github.com/lemomo-ai/lemo-opuscar.git'){throw 'Unexpected upstream reference checkout.'}
$dirty=(& git -C $checkout status --porcelain --untracked-files=no | Out-String).Trim()
if($LASTEXITCODE -ne 0 -or $dirty){throw 'Reference checkout must have no tracked changes.'}
$head=(& git -C $checkout rev-parse HEAD | Out-String).Trim()
if($LASTEXITCODE -ne 0 -or $head -notmatch '^[a-f0-9]{40}$'){throw 'Could not identify upstream commit.'}
if($Commit -and $head -ne $Commit){throw 'Cloned commit differs from requested commit. No pin written.'}
& git -C $checkout checkout --detach $head
if($LASTEXITCODE -ne 0){throw 'Could not detach checkout.'}
New-Item -ItemType Directory -Path $store -Force | Out-Null
$pin=Join-Path $store 'checkout-commit.txt'
if(Test-Path -LiteralPath $pin){if((Get-Item -LiteralPath $pin -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Linked pin refused.'};if((Get-Content -LiteralPath $pin -Raw).Trim() -ne $head){throw 'Existing research pin differs; preserve existing research before changing versions.'}}
else{[IO.File]::WriteAllText($pin,$head,[Text.Encoding]::ASCII)}
Write-Host "Pinned Lemo-Opuscar checkout: $head"
Write-Host 'No upstream scripts run, no paid model calls. Refresh Cinematic Style Lab.'
