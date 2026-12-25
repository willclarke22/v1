$ErrorActionPreference='Stop'
if ((Get-Location).Path.TrimEnd('\') -ine 'C:\Users\willc\projects\MyWay\v1-learning-experiment') {throw 'Run from MyWay project root'}
if ((& git branch --show-current) -ne 'myway/learning-sandbox-v3_7a') {throw 'Unexpected branch'}
if (Get-NetTCPConnection -LocalPort 3003 -State Listen -ErrorAction SilentlyContinue) {throw 'Stop the current Studio before launch'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'README.md') -Algorithm SHA256).Hash -ine '5dec130fcdc7920de6a5dd4c14a0a2ef9e6f36b5b2c4f1f71807b19f53e13726') {throw 'Changed file README.md'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'app.css') -Algorithm SHA256).Hash -ine '8ccb1f90b791b486991460eeab56576792a0722bb9b596f257f7204d8c015f33') {throw 'Changed file app.css'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'app.js') -Algorithm SHA256).Hash -ine '7aa6d325e849ae87f6030e4d5f7d74b9f85dfb2eff2b0e6d039122eec366da42') {throw 'Changed file app.js'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'frames.json') -Algorithm SHA256).Hash -ine '920e63f6558b186ab2531e113ceee1bed109d2a127e05f7e50ac7a0b5d5c2cb4') {throw 'Changed file frames.json'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'index.html') -Algorithm SHA256).Hash -ine '065e5206a24db418982fa402fbd522253dfb714f9fdb00e8eb4b96c5ac5a2b27') {throw 'Changed file index.html'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'lab.mjs') -Algorithm SHA256).Hash -ine 'c532f759f0cd5cf62e89f6b84ad8161780626f27c0fd1075fa5dec30f928acd0') {throw 'Changed file lab.mjs'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'stage.html') -Algorithm SHA256).Hash -ine '2f8ddc0d2befcfd7bbca572f9eb68c9c01be58c137c7f67bb7e306afa0f89d3e') {throw 'Changed file stage.html'}
$previous=$env:MYWAY_R68_FREEDOM
try {
 $env:MYWAY_R68_FREEDOM='1'
 & node (Join-Path $PSScriptRoot 'lab.mjs') serve
 if($LASTEXITCODE -ne 0){throw 'Conversation lab exited'}
} finally {$env:MYWAY_R68_FREEDOM=$previous}
