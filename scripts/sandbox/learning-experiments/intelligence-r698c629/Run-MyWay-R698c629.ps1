[CmdletBinding()]
param([ValidateSet('t0019','fresh')][string]$Turn='t0019',[ValidateRange(1,3)][int]$Repeats=1,[string]$CaseFile='',[decimal]$AuthorizeUSD=0)
$ErrorActionPreference='Stop'
if ((Get-Location).Path.TrimEnd('\') -ine 'C:\Users\willc\projects\MyWay\v1-learning-experiment') { throw 'Run from MyWay project root' }
if ((& git branch --show-current) -ne 'myway/learning-sandbox-v3_7a') {throw 'Unexpected branch'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'cases.json') -Algorithm SHA256).Hash -ine '551a2a26854cfdf496abce8742995788cddb9092dab7ed4211e803d0d698e28d') {throw 'Changed lab file cases.json'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'lab.mjs') -Algorithm SHA256).Hash -ine 'b146c44e5da49028cd1ec93665b6262ddc28cc09ec170608a1f01966ad26c08a') {throw 'Changed lab file lab.mjs'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'review.html') -Algorithm SHA256).Hash -ine 'a3d68e10d7a707c08a1812e21e6283e27e9bd1ceeed106219618e45239cb2881') {throw 'Changed lab file review.html'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'README.md') -Algorithm SHA256).Hash -ine '5053d9efe80c6e3b2dd1f5d6970a36d86093bcae06d12b704e9d74f89d3232a9') {throw 'Changed lab file README.md'}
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
