import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const launcher=fs.readFileSync(new URL('./Start-MyWay-R692A.ps1',import.meta.url),'utf8');
const cs=fs.readFileSync(new URL('./MyWayLocalServerJob.cs',import.meta.url),'utf8');
assert.match(cs,/JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE = 0x00002000/);
assert.match(cs,/CreateJobObject\(IntPtr.Zero, null\)/);
assert.match(cs,/AssignProcessToJobObject\(handle, child.Handle\)/);
assert.match(launcher,/if\(-?\s*\$serverJob\)\{\$serverJob.Dispose\(\)\}/);
assert.ok(launcher.indexOf('$serverJob=New-Object')<launcher.indexOf('$embedding=Start-Process'));
assert.ok(launcher.indexOf('$serverJob.Add($embedding)')>launcher.indexOf('$embedding=Start-Process'));
assert.ok(launcher.indexOf('$serverJob.Add($process)')>launcher.indexOf('$process=Start-Process'));
assert.ok(launcher.indexOf('$serverJob.Add($process)')<launcher.indexOf('Invoke-RestMethod'));
assert.match(launcher,/if\(!\(Get-NetTCPConnection -LocalPort 8001/);
assert.match(launcher,/if\(\$process -and !\$process.HasExited\)/);
assert.match(launcher,/Protected experiment branch required/);
assert.ok(!cs.includes('GetProcessesByName'));
if(process.platform==='win32') {
  const helper=fileURLToPath(new URL('./MyWayLocalServerJob.cs',import.meta.url)).replace(/'/g,"''");
  const command=String.raw`$ErrorActionPreference='Stop'; $job=$null; $owned=$null; $unowned=$null;
try {
 Add-Type -Path '${helper}'; $job=New-Object MyWayLocalServerJob;
 $owned=Start-Process -FilePath powershell.exe -ArgumentList '-NoProfile -NonInteractive -Command "Start-Sleep -Seconds 60"' -WindowStyle Hidden -PassThru;
 $unowned=Start-Process -FilePath powershell.exe -ArgumentList '-NoProfile -NonInteractive -Command "Start-Sleep -Seconds 60"' -WindowStyle Hidden -PassThru;
 $job.Add($owned); $job.Dispose(); $job=$null;
 if(!$owned.WaitForExit(10000)){throw 'Owned test child survived job closure'};
 if($unowned.HasExited){throw 'Unowned test child was affected'};
 Write-Host 'Windows job closes owned child and preserves unowned child.';
} finally {
 if($job){$job.Dispose()}; foreach($p in @($owned,$unowned)){if($p -and !$p.HasExited){$p.Kill();$p.WaitForExit()}};
}`;
  const r=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],{stdio:'inherit',timeout:45000});
  assert.equal(r.status,0,r.error?.message??'Windows job selftest failed');
} else console.log('Windows kernel job test skipped: non-Windows host. Installer runs it on Windows.');
console.log('Server lifecycle integration checks PASS.');
