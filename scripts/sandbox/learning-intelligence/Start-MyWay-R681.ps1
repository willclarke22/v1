[CmdletBinding()]
param([string]$ProjectRoot='C:\Users\willc\projects\MyWay\v1-learning-experiment',[int]$Port=8879,[switch]$Offline,[switch]$NativeBrowser,[switch]$BaselineBudgets,[switch]$LegacyPrompts)
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath $ProjectRoot).Path
$branch=(& git -C $root branch --show-current).Trim()
if($LASTEXITCODE -ne 0 -or $branch -ne 'myway/learning-sandbox-v3_7a'){throw 'Protected research branch required.'}
if($NativeBrowser -and $BaselineBudgets){throw 'Native browser requires expanded research profile.'}
$entry=Join-Path $root 'scripts/sandbox/learning-intelligence/r681/launch.py'
$argsList=@($entry,'--port',"$Port")
if($Offline){$argsList+='--offline'}
$oldPrompt=$env:MYWAY_R681_LEGACY_PROMPTS; $oldResource=$env:MYWAY_R65C3_RESOURCE_MODE; $oldFreedom=$env:MYWAY_R68_FREEDOM; $oldNative=$env:MYWAY_R68_NATIVE
$env:MYWAY_R681_LEGACY_PROMPTS='0'; if($LegacyPrompts){$env:MYWAY_R681_LEGACY_PROMPTS='1'}; $env:MYWAY_R65C3_RESOURCE_MODE='off'; $env:MYWAY_R68_FREEDOM='1'; $env:MYWAY_R68_NATIVE='0'
if($BaselineBudgets){$env:MYWAY_R68_FREEDOM='0'}
if($NativeBrowser){$env:MYWAY_R68_NATIVE='1';Write-Host 'EXPERIMENTAL native browser: generated code runs in an opaque sandboxed iframe; not hardened OS isolation. Use local research only. Assets off.'}
Push-Location -LiteralPath $root
try { & python @argsList; if($LASTEXITCODE -ne 0){throw 'Learning Lab stopped; inspect output above.'} }
finally { Pop-Location; $env:MYWAY_R681_LEGACY_PROMPTS=$oldPrompt; $env:MYWAY_R65C3_RESOURCE_MODE=$oldResource; $env:MYWAY_R68_FREEDOM=$oldFreedom; $env:MYWAY_R68_NATIVE=$oldNative }
