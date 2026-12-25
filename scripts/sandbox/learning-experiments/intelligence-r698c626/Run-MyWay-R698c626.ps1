[CmdletBinding()]
param([ValidateSet('t0018','t0019')][string]$Turn='t0018',[decimal]$AuthorizeUSD=0)
$ErrorActionPreference='Stop'
if ((Get-Location).Path.TrimEnd('\') -ine 'C:\Users\willc\projects\MyWay\v1-learning-experiment') { throw 'Run from MyWay project root' }
if ((& git branch --show-current) -ne 'myway/learning-sandbox-v3_7a') {throw 'Unexpected branch'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'cases.json') -Algorithm SHA256).Hash -ine 'f49f01f0a15bf7d4f653687c430d36ff4e195071d2d2b342951cb771b36901a4') {throw 'Changed lab file cases.json'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'lab.mjs') -Algorithm SHA256).Hash -ine '762fffbb37616b23fecb0842c1e85720aa8583e08fc556cbbee580e522fade51') {throw 'Changed lab file lab.mjs'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'review.html') -Algorithm SHA256).Hash -ine '92571a6f00de2957e9667642c26e5c1893284cee856a5dec600d5ff53e584482') {throw 'Changed lab file review.html'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'README.md') -Algorithm SHA256).Hash -ine 'a695379ef9f38ad842770d2106a3188812dc8a78ab2572032a3fa572b590afbe') {throw 'Changed lab file README.md'}
$lab=Join-Path $PSScriptRoot 'lab.mjs'
if($AuthorizeUSD -eq 0){
 & node $lab check
 if($LASTEXITCODE -ne 0){throw 'Offline checks failed'}
 Write-Host 'No authorization supplied. No live calls.'
 exit 0
}
if($AuthorizeUSD -lt 0 -or $AuthorizeUSD -gt 1){throw 'Invalid authorization'}
$cap=$AuthorizeUSD.ToString([System.Globalization.CultureInfo]::InvariantCulture)
& node $lab run $Turn $cap
if($LASTEXITCODE -ne 0){throw 'Stopped. Check console and any saved partial run before retrying.'}
$last=Get-ChildItem -LiteralPath $PSScriptRoot -Directory -Filter "run-$Turn-*" | Sort-Object CreationTimeUtc -Descending | Select-Object -First 1
Start-Process -FilePath (Join-Path $last.FullName 'Review.html')
