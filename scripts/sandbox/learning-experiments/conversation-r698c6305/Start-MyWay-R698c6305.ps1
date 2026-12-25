$ErrorActionPreference='Stop'
if ((Get-Location).Path.TrimEnd('\') -ine 'C:\Users\willc\projects\MyWay\v1-learning-experiment') {throw 'Run from MyWay project root'}
if ((& git branch --show-current) -ne 'myway/learning-sandbox-v3_7a') {throw 'Unexpected branch'}
if (Get-NetTCPConnection -LocalPort 3003 -State Listen -ErrorAction SilentlyContinue) {throw 'Stop the current Studio before launch'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'README.md') -Algorithm SHA256).Hash -ine '1d00d74776d649fe2a49e9ff738f8506bf1bf5e4c23a6cdc9d20abd53f61c1bf') {throw 'Changed file README.md'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'app.css') -Algorithm SHA256).Hash -ine 'be3acbd0ca7dd22d330caa2f3831b20477c5688bb9c5cfb6ef43fc7bfa8a14e8') {throw 'Changed file app.css'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'app.js') -Algorithm SHA256).Hash -ine '6edc71acb4af63f21e317fbc914d1e72d8a694c01bb185ed8b04750ee54a336c') {throw 'Changed file app.js'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'frames.json') -Algorithm SHA256).Hash -ine '920e63f6558b186ab2531e113ceee1bed109d2a127e05f7e50ac7a0b5d5c2cb4') {throw 'Changed file frames.json'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'index.html') -Algorithm SHA256).Hash -ine 'aa2ba7cd60420496832fc3e76c9ce658095925de606f406d8749901ad6d40673') {throw 'Changed file index.html'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'lab.mjs') -Algorithm SHA256).Hash -ine 'd9592ad001c6cfded56bcb78755d9a5e2315eae0d55ad93715ea177f668aed47') {throw 'Changed file lab.mjs'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'sheet.jpg') -Algorithm SHA256).Hash -ine '407bd8eb58c962c26edf74ccfb704905edcd323833e9371ff9e6f31c3eb241bc') {throw 'Changed file sheet.jpg'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'stage.html') -Algorithm SHA256).Hash -ine '2f8ddc0d2befcfd7bbca572f9eb68c9c01be58c137c7f67bb7e306afa0f89d3e') {throw 'Changed file stage.html'}
$previous=$env:MYWAY_R68_FREEDOM
try {
 $env:MYWAY_R68_FREEDOM='1'
 & node (Join-Path $PSScriptRoot 'lab.mjs') serve
 if($LASTEXITCODE -ne 0){throw 'Conversation lab exited'}
} finally {$env:MYWAY_R68_FREEDOM=$previous}
