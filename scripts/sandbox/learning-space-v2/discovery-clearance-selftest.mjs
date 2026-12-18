import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const python=process.env.MYWAY_PYTHON;if(!python)throw Error('Set MYWAY_PYTHON to the installed MyWay Playwright Python executable.');
const r=spawnSync(python,[fileURLToPath(new URL('./discovery-clearance-browser-check.py',import.meta.url))],{stdio:'inherit',timeout:90000,windowsHide:true});if(r.error||r.status!==0)throw Error('A2 browser qualification failed: '+(r.error?.message??r.status??r.signal));
