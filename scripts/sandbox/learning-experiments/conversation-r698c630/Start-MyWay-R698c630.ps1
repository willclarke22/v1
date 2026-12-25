$ErrorActionPreference='Stop'
if ((Get-Location).Path.TrimEnd('\') -ine 'C:\Users\willc\projects\MyWay\v1-learning-experiment') {throw 'Run from MyWay project root'}
if ((& git branch --show-current) -ne 'myway/learning-sandbox-v3_7a') {throw 'Unexpected branch'}
if (Get-NetTCPConnection -LocalPort 3003 -State Listen -ErrorAction SilentlyContinue) {throw 'Stop the current Studio before launch'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'index.html') -Algorithm SHA256).Hash -ine 'dbf2d147d80e8fe8c7c65de20c6015a8518c73d18f5b36a094d95691d1187576') {throw 'Changed lab file index.html'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'app.js') -Algorithm SHA256).Hash -ine 'cb0bdb99123115010214b62da4c02adbc77c77adf10d9e11a037a67d070b89e4') {throw 'Changed lab file app.js'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'app.css') -Algorithm SHA256).Hash -ine '8ccb1f90b791b486991460eeab56576792a0722bb9b596f257f7204d8c015f33') {throw 'Changed lab file app.css'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'lab.mjs') -Algorithm SHA256).Hash -ine 'b27a260277cc938c1ab00b8db5e329d4ad09fde6e4fbb08321b117c8057a02cd') {throw 'Changed lab file lab.mjs'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'stage.html') -Algorithm SHA256).Hash -ine 'f80fa0e140da28163cadbd879b9710d5dbb94ce9e2ecd7d20d787a24ef6340d6') {throw 'Changed lab file stage.html'}
if ((Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'README.md') -Algorithm SHA256).Hash -ine '4a9cb3e970acf8de56fa821a3e37529bbd6f2f6727307126750a736a638c8e13') {throw 'Changed lab file README.md'}
$previous=$env:MYWAY_R68_FREEDOM
try {
 $env:MYWAY_R68_FREEDOM='1'
 & node (Join-Path $PSScriptRoot 'lab.mjs') serve
 if($LASTEXITCODE -ne 0){throw 'Conversation lab exited'}
} finally {$env:MYWAY_R68_FREEDOM=$previous}
