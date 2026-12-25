[CmdletBinding()]
param([ValidateSet('t0019','fresh')][string]$Turn='t0019',[ValidateRange(1,3)][int]$Repeats=1,[string]$CaseFile='',[decimal]$AuthorizeUSD=0)
$ErrorActionPreference='Stop'
if ((Get-Location).Path.TrimEnd('\') -ine 'C:\Users\willc\projects\MyWay\v1-learning-experiment') { throw 'Run from MyWay project root' }
if ((& git branch --show-current) -ne 'myway/learning-sandbox-v3_7a') {throw 'Unexpected branch'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'cases.json') -Algorithm SHA256).Hash -ine '4b764ee887c6891c2af1378078b52194e5ab1748903e91d484e78032833338b7') {throw 'Changed lab file cases.json'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'lab.mjs') -Algorithm SHA256).Hash -ine 'b365b0afe0d04e253d23136af957b8ee491b7d2a40344f4b84cc04d8dba2c182') {throw 'Changed lab file lab.mjs'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'review.html') -Algorithm SHA256).Hash -ine 'eae9a50dd195d3a3b10968d8dd49e7669c424270c4239064045ac09f546c4898') {throw 'Changed lab file review.html'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'README.md') -Algorithm SHA256).Hash -ine 'f3ae63d02e744a95cb2a0b6c30e8ac5562bb992e4d3f796802a3416132930cac') {throw 'Changed lab file README.md'}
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
