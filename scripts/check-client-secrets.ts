import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
const names=['AXIS_SECRET','DATABASE_URL','STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET','MERCADOPAGO_ACCESS_TOKEN','MERCADOPAGO_WEBHOOK_SECRET','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY','RESEND_API_KEY','CRON_SECRET'];
const secrets=names.map(name=>({name,value:process.env[name]||''})).filter(item=>item.value.length>=16);
if(process.env.DATABASE_URL){const password=decodeURIComponent(new URL(process.env.DATABASE_URL).password);if(password.length>=16)secrets.push({name:'DATABASE_PASSWORD',value:password});}
const findings:{key:string;file:string}[]=[];let files=0;
function scan(folder:string){for(const item of readdirSync(folder,{withFileTypes:true})){const file=path.join(folder,item.name);if(item.isDirectory())scan(file);else if(/\.(js|css|map)$/.test(item.name)){files++;const content=readFileSync(file,'utf8');for(const secret of secrets)if(content.includes(secret.value))findings.push({key:secret.name,file:path.relative('.next/static',file)});}}}
scan('.next/static');mkdirSync('docs/evidence',{recursive:true});
const result={status:findings.length?'FAIL':'PASS',files,configuredValuesChecked:secrets.length,findings};writeFileSync('docs/evidence/client-bundle-scan.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));if(findings.length)process.exitCode=1;
