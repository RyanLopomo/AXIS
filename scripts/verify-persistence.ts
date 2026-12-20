import { Pool } from 'pg';
import { randomBytes, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

async function main(){
  const source=process.env.DATABASE_URL!;const url=new URL(source);
  if(!['127.0.0.1','localhost'].includes(url.hostname)||url.port!=='55432')throw new Error('Only the task-local database may be restarted.');
  const fixture=JSON.parse(readFileSync('../.cache/axis-commerce-recovery-20261204/e2e-fixture.json','utf8'));
  if(!/^axis_e2e_[a-f0-9]{12}$/.test(fixture.schema))throw new Error('Invalid isolated schema.');
  async function snapshot(){const pool=new Pool({connectionString:source});const rows=[];
    try{for(const schema of ['public',fixture.schema])for(const [table,key]of [['products','id'],['site_settings','key'],['administrators','id'],['sessions','token_hash'],['orders','id'],['audit_logs','id']]){
      const row=(await pool.query(`SELECT count(*)::int AS count,md5(COALESCE(jsonb_agg(to_jsonb(t) ORDER BY ${key})::text,'[]')) AS fingerprint FROM ${schema}.${table} t`)).rows[0];rows.push({environment:schema==='public'?'development':'synthetic',table,...row});}
      return rows;
    }finally{await pool.end();}}
  const before=await snapshot();
  execFileSync('docker',['restart','axis-site-commerce-dev'],{stdio:'pipe',windowsHide:true,timeout:30000});
  let ready=false;for(let i=0;i<20;i++){try{execFileSync('docker',['exec','axis-site-commerce-dev','pg_isready','-U','axis_site','-d','axis_site'],{stdio:'pipe',windowsHide:true});ready=true;break;}catch{await new Promise(resolve=>setTimeout(resolve,500));}}
  if(!ready)throw new Error('Database restart did not recover.');
  const after=await snapshot();if(JSON.stringify(before)!==JSON.stringify(after))throw new Error('Persistence mismatch.');
  const pool=new Pool({connectionString:fixture.databaseUrl});const raw=randomBytes(32).toString('base64url');
  try{const admin=(await pool.query('SELECT id FROM administrators WHERE email=$1',[fixture.email])).rows[0];
    await pool.query("INSERT INTO sessions(token_hash,administrator_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[createHash('sha256').update(raw).digest('hex'),admin.id]);
  }finally{await pool.end();}
  const headers={Cookie:'axis_session='+raw};let recovered=false;let recoveryAttempts=0;
  for(let i=0;i<5;i++){recoveryAttempts++;const response=await fetch('http://127.0.0.1:3418/api/admin/session',{headers,signal:AbortSignal.timeout(15000)});if(response.ok){recovered=true;break;}await new Promise(resolve=>setTimeout(resolve,200));}
  if(!recovered)throw new Error('Application did not reconnect.');
  const latencies:number[]=[];const statuses:number[]=[];
  for(let round=0;round<6;round++)await Promise.all(Array.from({length:4},async()=>{const start=performance.now();const response=await fetch('http://127.0.0.1:3418/api/admin/dashboard',{headers,signal:AbortSignal.timeout(15000)});await response.arrayBuffer();latencies.push(performance.now()-start);statuses.push(response.status); }));
  latencies.sort((a,b)=>a-b);const ok=statuses.every(value=>value===200);
  const result={status:ok?'PASS':'FAIL',restartPersistence:{status:'PASS',tables:after.map(({environment,table,count})=>({environment,table,count})),applicationReconnected:true,recoveryAttempts},controlledLoad:{requests:24,concurrency:4,approved:statuses.filter(value=>value===200).length,failed:statuses.filter(value=>value!==200).length,p50Ms:latencies[Math.floor(latencies.length*.5)],p95Ms:latencies[Math.ceil(latencies.length*.95)-1],dataset:'Synthetic empty-sales dashboard; not a production capacity claim.'}};
  writeFileSync('../.cache/axis-commerce-recovery-20261204/persistence.json',JSON.stringify(result,null,2));console.log(JSON.stringify({status:result.status,tables:after.length,requests:24,approved:result.controlledLoad.approved,p95Ms:result.controlledLoad.p95Ms}));if(!ok)process.exitCode=1;
}
main().catch(()=>{console.error('Controlled persistence verification failed. Inspect the isolated environment.');process.exitCode=1;});
