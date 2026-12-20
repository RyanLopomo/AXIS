import { randomBytes, createHash } from 'node:crypto';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Pool } from 'pg';
import { chromium, expect } from '@playwright/test';

const destination='../.cache/axis-commerce-recovery-20261204';
const fixture=JSON.parse(readFileSync(destination+'/e2e-fixture.json','utf8'));
const url=new URL(fixture.databaseUrl);
if(!['localhost','127.0.0.1'].includes(url.hostname)||!/^axis_e2e_[a-f0-9]+$/.test(fixture.schema)||url.searchParams.get('options')!=='-c search_path='+fixture.schema)throw new Error('Synthetic loopback database required.');
const pool=new Pool({connectionString:url.href});
const raw=randomBytes(32).toString('base64url');const hash=createHash('sha256').update(raw).digest('hex');
const headersFile=destination+'/lighthouse-synthetic-headers.json';
const sections=[['dashboard','Visão geral'],['products','Produtos'],['media','Biblioteca'],['content','Conteúdo'],['contacts','Contatos'],['payments','Pagamentos'],['orders','Pedidos'],['audit','Segurança']];
async function main(){try{
  await pool.query("INSERT INTO sessions(token_hash,administrator_id,expires_at) SELECT $1,id,now()+interval '15 minutes' FROM administrators WHERE email=$2",[hash,fixture.email]);
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const screens=[];
  try{
    const context=await browser.newContext({viewport:{width:1366,height:900},reducedMotion:'reduce'});
    await context.addCookies([{name:'axis_session',value:raw,domain:'127.0.0.1',path:'/',httpOnly:true,sameSite:'Strict'}]);
    const page=await context.newPage();
    const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
    for(const [id,label] of sections){
      const started=performance.now();
      const resource=['content','contacts'].includes(id)?'settings':id;
      const responsePromise=page.waitForResponse(response=>response.url().includes('/api/admin/'+resource)&&response.request().method()==='GET');
      if(id==='dashboard')await page.goto('http://127.0.0.1:3418/admin');
      else await page.getByRole('button',{name:label,exact:true}).click();
      const response=await responsePromise;if(!response.ok())throw new Error('Profile API failed.');
      await expect(page.getByRole('heading',{name:label,exact:true,level:1})).toBeVisible();
      await expect(page.getByRole('status').filter({hasText:'Carregando informações'})).toHaveCount(0);
      await expect(page.getByRole('heading',{name:'Não foi possível carregar'})).toHaveCount(0);
      screens.push({screen:id,readyMs:performance.now()-started,httpStatus:response.status()});
    }
    if(errors.length)throw new Error('Client errors observed.');
  }finally{await browser.close();}
  writeFileSync(headersFile,JSON.stringify({Cookie:'axis_session='+raw}));
  const reportFile=destination+'/lighthouse-admin-authenticated.json';
  execFileSync(process.execPath,['node_modules/lighthouse/cli/index.js','http://127.0.0.1:3418/admin','--quiet','--chrome-flags=--headless --no-sandbox','--extra-headers='+headersFile,'--output=json','--output-path='+reportFile,'--only-categories=performance,accessibility,best-practices,seo'],{env:{...process.env,CHROME_PATH:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'},stdio:'pipe',timeout:120000});
  const lighthouse=JSON.parse(readFileSync(reportFile,'utf8'));
  const report={status:'PASS',scope:'Synthetic authenticated dashboard and eight administrative screens; local laboratory, one sample per screen, no production capacity claim.',screens,lighthouse:{scores:Object.fromEntries(Object.entries(lighthouse.categories).map(([key,value])=>[key,Math.round((value as {score:number}).score*100)])),lcp:lighthouse.audits['largest-contentful-paint'].numericValue,cls:lighthouse.audits['cumulative-layout-shift'].numericValue,tbt:lighthouse.audits['total-blocking-time'].numericValue}};
  writeFileSync(destination+'/admin-performance.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{
  rmSync(headersFile,{force:true});
  await pool.query('UPDATE sessions SET revoked_at=now() WHERE token_hash=$1',[hash]);
  await pool.end();
}}
main().catch(error=>{let message=error instanceof Error?error.message:'Unknown profiling error';for(const value of [fixture.databaseUrl,fixture.password,raw,url.password])if(value)message=message.replaceAll(value,'[redacted]');console.error('Administrative profiling failed: '+message.slice(0,700));process.exitCode=1;});
