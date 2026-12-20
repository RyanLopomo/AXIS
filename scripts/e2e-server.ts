import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
const fixture=JSON.parse(readFileSync('../.cache/axis-commerce-recovery-20261204/e2e-fixture.json','utf8'));
const url=new URL(fixture.databaseUrl);
if(!['127.0.0.1','localhost'].includes(url.hostname)||!/^axis_e2e_[a-f0-9]+$/.test(fixture.schema)||url.searchParams.get('options')!=='-c search_path='+fixture.schema)throw new Error('Unsafe test database configuration.');
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3418'],{
  env:{...process.env,DATABASE_URL:fixture.databaseUrl,SITE_URL:'http://127.0.0.1:3418'},stdio:'inherit',windowsHide:true});
process.on('SIGINT',()=>child.kill());process.on('SIGTERM',()=>child.kill());
child.on('exit',code=>{process.exitCode=code||0;});
