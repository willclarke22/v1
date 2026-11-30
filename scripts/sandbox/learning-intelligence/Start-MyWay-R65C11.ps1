[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '../../..')
if ((git branch --show-current) -ne 'myway/learning-sandbox-v3_7a') { throw 'Wrong research branch' }
& node (Join-Path $PSScriptRoot 'r65c11/server.mjs')
if ($LASTEXITCODE -ne 0) { throw 'R6.5C.1.1 server failed.' }
