$ErrorActionPreference='Stop'
$python = Join-Path (Get-Location).Path '.myway-patch-backups\r62b4-browser-runtime\venv\Scripts\python.exe'
if (!(Test-Path -LiteralPath $python)) { throw 'Private replay Python missing. Browser verification unavailable.' }
& $python -I (Join-Path $PSScriptRoot 'Verify-MyWay-R698c6351055.py')
if ($LASTEXITCODE -ne 0) { throw 'Browser test incomplete. Inspect the output. No source rollback performed.' }
