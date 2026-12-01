[CmdletBinding()]
param(
    [string]$ProjectRoot = 'C:\Users\willc\projects\MyWay\v1-learning-experiment',
    [switch]$EnableLocalEmbeddings
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $ProjectRoot).Path
if ((Split-Path $root -Leaf) -cne 'v1-learning-experiment') { throw 'Wrong experiment directory.' }
$branch = (& git -C $root branch --show-current | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $branch -cne 'myway/learning-sandbox-v3_7a') { throw 'Protected experiment branch required.' }
& node (Join-Path $root 'scripts/sandbox/learning-space-v2/selftest.mjs')
if ($LASTEXITCODE -ne 0) { throw 'R6.9.1 offline tests failed.' }
$old = [Environment]::GetEnvironmentVariable('MYWAY_R691_LOCAL_EMBEDDINGS','Process')
try {
    $env:MYWAY_R691_LOCAL_EMBEDDINGS = '0'
    if ($EnableLocalEmbeddings) { $env:MYWAY_R691_LOCAL_EMBEDDINGS = '1' }
    Write-Host 'New Learning Space: http://127.0.0.1:3001/learning-space' -ForegroundColor Cyan
    Write-Host 'No legacy topics are read by the new page. This delegates to the existing guarded Next.js launcher.'
    if ($EnableLocalEmbeddings) { Write-Host 'Optional MiniLM preview enabled at http://127.0.0.1:8001; only explicit demo actions will request embeddings.' }
    & (Join-Path $root 'scripts/sandbox/start-local.ps1') -Experiment $root
} finally {
    if ($null -eq $old) { Remove-Item Env:MYWAY_R691_LOCAL_EMBEDDINGS -ErrorAction SilentlyContinue }
    else { $env:MYWAY_R691_LOCAL_EMBEDDINGS = $old }
}
