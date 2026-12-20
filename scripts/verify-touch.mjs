import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const {chromium,webkit,devices,expect}=await import(pathToFileURL(path.resolve('node_modules/@playwright/test/index.mjs')).href);
const cases=[];
for(const [name,engine,device,options] of [['Android emulado',chromium,'Pixel 7',{channel:'chrome'}],['iOS emulado',webkit,'iPhone 13',{}]]){
  const browser=await engine.launch({headless:true,...options});
  try{
    const context=await browser.newContext({...devices[device],reducedMotion:'reduce'});
    const page=await context.newPage();
    await page.goto('http://127.0.0.1:3418/recuperar');
    await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
    await page.getByRole('button',{name:'Alternar tema de cores'}).tap();
    await expect(page.locator('html')).toHaveAttribute('data-theme','light');
    await page.getByLabel('E-mail da compra').tap();
    await expect(page.getByLabel('E-mail da compra')).toBeFocused();
    await page.getByLabel('E-mail da compra').fill('synthetic-touch@example.invalid');
    await page.getByRole('button',{name:'Enviar link de recuperação'}).tap();
    await expect(page.getByRole('status')).toContainText('ainda não configurada');
    await expect(page.getByRole('button',{name:'Enviar link de recuperação'})).toBeEnabled();
    cases.push({name,status:'PASS',version:browser.version(),scope:'Emulated tap on theme switch, email focus and recovery submission with bounded unavailable-service feedback; no physical device claim.'});
  }finally{await browser.close();}
}
const report={status:'PASS',executed:cases.length,passed:cases.length,failed:0,skipped:0,cases};
fs.writeFileSync('../.cache/axis-commerce-recovery-20261204/touch-check.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
