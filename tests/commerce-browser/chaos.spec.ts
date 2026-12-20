import { test, expect } from '@playwright/test';
import { Pool } from 'pg';
import { randomBytes, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const fixture=JSON.parse(readFileSync('../.cache/axis-commerce-recovery-20261204/e2e-fixture.json','utf8'));
test.beforeEach(async({context})=>{
  const pool=new Pool({connectionString:fixture.databaseUrl});const raw=randomBytes(32).toString('base64url');
  const admin=(await pool.query('SELECT id FROM administrators WHERE email=$1',[fixture.email])).rows[0];
  await pool.query("INSERT INTO sessions(token_hash,administrator_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[createHash('sha256').update(raw).digest('hex'),admin.id]);await pool.end();
  await context.addCookies([{name:'axis_session',value:raw,url:'http://127.0.0.1:3418',httpOnly:true,sameSite:'Strict'}]);
});
test('slow API displays loading and bounded feedback',async({page})=>{
  await page.route('**/api/admin/dashboard',async route=>{await new Promise(resolve=>setTimeout(resolve,800));await route.continue();});
  await page.goto('/admin');await expect(page.getByRole('status',{name:''}).filter({hasText:'Carregando informações'})).toBeVisible();await expect(page.getByText('Receita bruta',{exact:true})).toBeVisible();
});
for(const status of [429,500])test(`HTTP ${status} preserves edits and does not retry automatically`,async({page})=>{
  await page.goto('/admin');await page.getByRole('button',{name:'Produtos',exact:true}).click();await page.getByRole('button',{name:'Adicionar produto'}).click();
  await page.getByLabel('Nome',{exact:true}).fill('Rascunho sintético protegido');await page.getByLabel('Slug (endereço)').fill('rascunho-protegido');let calls=0;
  await page.route('**/api/admin/products',route=>{if(route.request().method()==='POST'){calls++;return route.fulfill({status,contentType:'application/json',body:JSON.stringify({error:'Falha sintética controlada.'})});}return route.continue();});
  await page.getByRole('button',{name:'Salvar rascunho',exact:true}).click();await expect(page.getByRole('status')).toContainText('Falha sintética controlada.');await expect(page.getByLabel('Nome',{exact:true})).toHaveValue('Rascunho sintético protegido');expect(calls).toBe(1);
});
test('offline save preserves form and recovers without infinite requests',async({page,context})=>{
  await page.goto('/admin');await page.getByRole('button',{name:'Produtos',exact:true}).click();await page.getByRole('button',{name:'Adicionar produto'}).click();await page.getByLabel('Nome',{exact:true}).fill('Edição offline');
  await context.setOffline(true);await page.getByRole('button',{name:'Salvar rascunho',exact:true}).click();await expect(page.getByRole('status')).toContainText('Os campos foram mantidos.');await expect(page.getByLabel('Nome',{exact:true})).toHaveValue('Edição offline');await context.setOffline(false);
});
test('dangerous and oversized uploads are rejected through authenticated HTTP API',async({page})=>{
  await page.goto('/admin');const session=await(await page.request.get('/api/admin/session')).json();
  const headers={Origin:'http://127.0.0.1:3418','X-CSRF-Token':session.csrf};
  const executable=await page.request.post('/api/admin/media',{headers,multipart:{file:{name:'synthetic.exe',mimeType:'application/octet-stream',buffer:Buffer.from('MZ synthetic executable')}}});expect(executable.status()).toBe(400);
  const large=await page.request.post('/api/admin/media',{headers,multipart:{file:{name:'synthetic.png',mimeType:'image/png',buffer:Buffer.alloc(4*1024*1024+65536)}}});expect(large.status()).toBe(413);
});
test('valid browser-generated video reaches storage configuration after structural validation',async({page})=>{
  await page.goto('/admin');const session=await(await page.request.get('/api/admin/session')).json();
  const bytes=await page.evaluate(async()=>{const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;const painter=canvas.getContext('2d')!;const stream=canvas.captureStream(10);const recorder=new MediaRecorder(stream,{mimeType:'video/webm'});const chunks:BlobPart[]=[];recorder.ondataavailable=event=>chunks.push(event.data);const complete=new Promise<number[]>(resolve=>{recorder.onstop=async()=>resolve(Array.from(new Uint8Array(await new Blob(chunks,{type:'video/webm'}).arrayBuffer())));});recorder.start();for(let i=0;i<12;i++){painter.fillStyle=i%2?'#102030':'#203040';painter.fillRect(0,0,160,90);painter.fillStyle='#ffffff';painter.fillText('SYNTHETIC TEST ONLY',5,45);await new Promise(resolve=>setTimeout(resolve,100));}recorder.stop();stream.getTracks().forEach(track=>track.stop());return complete;});
  const response=await page.request.post('/api/admin/media',{headers:{Origin:'http://127.0.0.1:3418','X-CSRF-Token':session.csrf},multipart:{file:{name:'synthetic-only.webm',mimeType:'video/webm',buffer:Buffer.from(bytes)}}});expect(response.status()).toBe(503);expect((await response.json()).error).toContain('Armazenamento privado');
});
test('authenticated cross-origin writes are rejected',async({page})=>{
  await page.goto('/admin');const session=await(await page.request.get('/api/admin/session')).json();const response=await page.request.post('/api/admin/products',{headers:{Origin:'https://attacker.invalid','X-CSRF-Token':session.csrf},data:{}});expect(response.status()).toBe(403);
});
test('CSP uses a new script nonce and blocks untrusted parser-inserted code',async({page,request})=>{
  // Model untrusted HTML in the server response. DevTools evaluation itself is already trusted execution.
  await page.route('**/admin',async route=>{const response=await route.fetch();const html=await response.text();await route.fulfill({response,body:html.replace('</head>','<script>window.__axisInjectedScript = true</script></head>')});});
  const response=await page.goto('/admin');const first=response!.headers()['content-security-policy'];expect(first).toContain("'strict-dynamic'");const nonce=first.match(/'nonce-([^']+)'/)?.[1];expect(nonce).toBeTruthy();
  const next=(await request.get('/admin')).headers()['content-security-policy'];expect(next).not.toBe(first);
  await expect(page.getByRole('heading',{name:'Visão geral',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>Object.hasOwn(window,'__axisInjectedScript'))).toBe(false);
});
test('home leaves scrolling under visitor control and navigates to sections on request',async({browser})=>{
  const context=await browser.newContext({baseURL:'http://127.0.0.1:3418',reducedMotion:'no-preference',viewport:{width:1366,height:900}});const page=await context.newPage();
  await page.goto('/');await expect(page.getByRole('heading',{level:1})).toBeVisible();await page.waitForTimeout(6500);expect(await page.evaluate(()=>window.scrollY)).toBe(0);
  await page.locator('a[href="#sobre"]').first().click();await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThan(0);await expect(page.locator('#sobre')).toBeInViewport();await context.close();
});
