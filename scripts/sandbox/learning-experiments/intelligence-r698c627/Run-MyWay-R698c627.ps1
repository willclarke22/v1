[CmdletBinding()]
param([ValidateSet('t0018','t0019','fresh')][string]$Turn='t0019',[ValidateRange(1,3)][int]$Repeats=1,[string]$CaseFile='',[decimal]$AuthorizeUSD=0)
$ErrorActionPreference='Stop'
if ((Get-Location).Path.TrimEnd('\') -ine 'C:\Users\willc\projects\MyWay\v1-learning-experiment') { throw 'Run from MyWay project root' }
if ((& git branch --show-current) -ne 'myway/learning-sandbox-v3_7a') {throw 'Unexpected branch'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'cases.json') -Algorithm SHA256).Hash -ine 'f49f01f0a15bf7d4f653687c430d36ff4e195071d2d2b342951cb771b36901a4') {throw 'Changed lab file cases.json'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'lab.mjs') -Algorithm SHA256).Hash -ine '7f6d48c50d07e56330d94a296556035101be4de9bdaa6e58634efda8c59489f3') {throw 'Changed lab file lab.mjs'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'review.html') -Algorithm SHA256).Hash -ine 'b60f378d6f86c6d4c53fe9ebb2521a4c5dd98df845e4fe417174fb57dd9bda6d') {throw 'Changed lab file review.html'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'README.md') -Algorithm SHA256).Hash -ine '9381f4bc6735998bb361ae160c185d71bb4c2e05e44a9fa869140f36ea578c9c') {throw 'Changed lab file README.md'}
$lab=Join-Path $PSScriptRoot 'lab.mjs'
if($AuthorizeUSD -eq 0){
 & node $lab check
 if($LASTEXITCODE -ne 0){throw 'Offline checks failed'}
 Write-Host 'No authorization supplied. No live calls.'
 exit 0
}
if($AuthorizeUSD -lt 0 -or $AuthorizeUSD -gt 5){throw 'Invalid authorization'}
$cap=$AuthorizeUSD.ToString([System.Globalization.CultureInfo]::InvariantCulture)
$inputPath='-'
if($Turn -eq 'fresh'){
 if(!$CaseFile){throw 'Supply -CaseFile for a new question'}
 $inputPath=(Resolve-Path -LiteralPath $CaseFile).Path
} elseif($CaseFile){throw 'CaseFile requires fresh'}
& node $lab run $Turn $cap $Repeats $inputPath
if($LASTEXITCODE -ne 0){throw 'Stopped. Check console and any saved partial run before retrying.'}
$last=Get-ChildItem -LiteralPath $PSScriptRoot -Directory -Filter "run-$Turn-*" | Sort-Object CreationTimeUtc -Descending | Select-Object -First 1
Start-Process -FilePath (Join-Path $last.FullName 'Review.html')
