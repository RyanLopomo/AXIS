import { randomBytes, randomUUID } from 'node:crypto';
import { writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { Pool } from 'pg';
import { hashPassword } from '../src/server/security';

async function main(){
  const source=process.env.DATABASE_URL!;const url=new URL(source);
  if(!['127.0.0.1','localhost'].includes(url.hostname))throw new Error('Only isolated loopback databases are allowed.');
  const pool=new Pool({connectionString:source});const schema='axis_e2e_'+randomBytes(6).toString('hex');
  await pool.query(`CREATE SCHEMA ${schema}`);url.searchParams.set('options','-c search_path='+schema);
  const environment={...process.env,DATABASE_URL:url.href};
  execFileSync(process.execPath,['--import','tsx','scripts/database.ts','migrate'],{env:environment,stdio:'pipe'});
  execFileSync(process.execPath,['--import','tsx','scripts/database.ts','seed'],{env:environment,stdio:'pipe'});
  const email='synthetic-owner@example.invalid';const password='Synthetic E2E phrase #2026!';
  await pool.query(`INSERT INTO ${schema}.administrators(id,email,password_hash) VALUES($1,$2,$3)`,[randomUUID(),email,await hashPassword(password)]);
  await mkdir('../.cache/axis-commerce-recovery-20261204',{recursive:true});
  await writeFile('../.cache/axis-commerce-recovery-20261204/e2e-fixture.json',JSON.stringify({schema,databaseUrl:url.href,email,password}));
  await pool.end();console.log('Isolated synthetic E2E database ready.');
}
main().catch(()=>{console.error('E2E preparation failed.');process.exitCode=1;});
