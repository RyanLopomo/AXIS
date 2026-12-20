import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const destination='../.cache/axis-commerce-recovery-20261204';mkdirSync(destination,{recursive:true});
const routes=process.argv.includes('--home')?['/']:['/','/astock','/axisclipes','/termos','/privacidade','/admin','/recuperar','/produtos/astock','/produtos/axisclipes','/produtos/crison-im-veis','/produtos/pizza-fire','/compra/00000000-0000-4000-a000-000000000000'];
const results=[];
for(const [index,route]of routes.entries()){
  const file=`${destination}/lighthouse-route-${index}.json`;
  execFileSync(process.execPath,['node_modules/lighthouse/cli/index.js','http://127.0.0.1:3417'+route,'--quiet','--chrome-flags=--headless --no-sandbox','--output=json','--output-path='+file,'--only-categories=performance,accessibility,best-practices,seo'],{env:{...process.env,CHROME_PATH:process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'},stdio:'pipe',timeout:120000});
  const report=JSON.parse(readFileSync(file,'utf8'));const metrics=report.audits.metrics.details.items[0];
  const row={route,scores:Object.fromEntries(Object.entries(report.categories).map(([key,value])=>[key,Math.round((value as {score:number}).score*100)])),lcp:report.audits['largest-contentful-paint'].numericValue,observedLcp:metrics.observedLargestContentfulPaint,cls:report.audits['cumulative-layout-shift'].numericValue,tbt:report.audits['total-blocking-time'].numericValue};
  results.push(row);writeFileSync(destination+'/performance-routes.json',JSON.stringify(results,null,2));console.log(JSON.stringify(row));
}
