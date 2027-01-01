import { DEFAULT_SEO_DESCRIPTION, DEFAULT_SEO_TITLE } from '../../src/config/siteMetadata';
import { test, before, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes, scryptSync } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Pool, type QueryConfig, type QueryResult } from 'pg';
import sharp from 'sharp';
import { database, query, transaction } from '../../src/server/db';
import { hashPassword, verifyPassword, passwordSchema, hash, encrypt, decrypt, rateLimit, bodyBytes, originCheck, sign, HttpError } from '../../src/server/security';
import { login, authorize, reauthenticate, sessionCookie, cookieName } from '../../src/server/auth';
import { productSchema } from '../../src/server/contracts';
import { saveProduct, productAction, publicState, saveSettings } from '../../src/server/catalog';
import { canTransition, cents } from '../../src/server/payment-state';
import { startCheckout as checkoutService, applyVerifiedPayment, orderToken, verifyOrderAccess, authorizeDownload, reconcilePayment, requestRefund } from '../../src/server/orders';
import { validateMedia, signedObject } from '../../src/server/storage';
import { verifyMercadoSignature, paymentConfiguration, validateMercadoEnvironment, type VerifiedPayment } from '../../src/server/providers';
import { consumeRecovery, verifyCron, sendOutbox, flushOutbox } from '../../src/server/recovery';
import { GET as adminGET, POST as adminPOST } from '../../app/api/admin/[...path]/route';

const source=process.env.DATABASE_URL!;const sourceUrl=new URL(source);const schema='axis_test_'+randomBytes(6).toString('hex');
if(!['127.0.0.1','localhost'].includes(sourceUrl.hostname))throw new Error('Tests require a local isolated database.');
const control=new Pool({connectionString:source});sourceUrl.searchParams.set('options','-c search_path='+schema);process.env.DATABASE_URL=sourceUrl.href;
process.env.SITE_URL='http://127.0.0.1:3417';process.env.PAYMENT_ENV='sandbox';process.env.STRIPE_ACCOUNT_ID='acct_synthetic_only';process.env.MERCADOPAGO_COLLECTOR_ID='123456789';
process.env.STRIPE_SECRET_KEY='sk_test_synthetic_no_network';process.env.STRIPE_WEBHOOK_SECRET='synthetic-webhook-only';
process.env.MERCADOPAGO_ACCESS_TOKEN='TEST-synthetic-no-network';process.env.MERCADOPAGO_WEBHOOK_SECRET='synthetic-webhook-only';
process.env.COMMERCE_LEGAL_APPROVED='true';
const adminId=randomUUID();
const password='Synthetic local test phrase #2026';let rawSession='';let productId='';let product:ReturnType<typeof productSchema.parse>;
const startCheckout:typeof checkoutService=(request,input,provider,delivery=()=>true)=>checkoutService(request,input,provider,delivery);
const request=(path:string,body?:object,session=rawSession)=>new Request('http://127.0.0.1:3417'+path,{method:body?'POST':'GET',headers:{Origin:process.env.SITE_URL!,'Content-Type':'application/json',Cookie:`${cookieName}=${session}`,'X-CSRF-Token':session?sign('csrf:'+session):''},body:body?JSON.stringify(body):undefined});
const context=(path:string)=>({params:Promise.resolve({path:path.split('/')})});
before(async()=>{
  await control.query(`CREATE SCHEMA ${schema}`);
  execFileSync(process.execPath,['--import','tsx','scripts/database.ts','migrate'],{env:process.env,stdio:'pipe'});
  execFileSync(process.execPath,['--import','tsx','scripts/database.ts','seed'],{env:process.env,stdio:'pipe'});
  await query('INSERT INTO administrators(id,email,password_hash) VALUES($1,$2,$3)',[adminId,'owner@example.invalid',await hashPassword(password)]);
  const row=(await query("SELECT * FROM products WHERE slug='astock'")).rows[0];productId=row.id;product=row.data;
});
after(async()=>{await database().end();await control.query(`DROP SCHEMA ${schema} CASCADE`);await control.end();});

test('migrations are repeatable and preserve checksum verification',async()=>{assert.doesNotThrow(()=>execFileSync(process.execPath,['--import','tsx','scripts/database.ts','migrate'],{env:process.env,stdio:'pipe'}));assert.equal((await query('SELECT * FROM schema_migrations')).rowCount,9);});
test('SEO migration updates untouched defaults and keeps edited texts',async()=>{
  const client=await control.connect();const legacy=schema+'_seo';const sql=readFileSync('db/migrations/009_seo_defaults.sql','utf8');
  try{
    await client.query('BEGIN');await client.query('CREATE SCHEMA '+legacy);await client.query('SET LOCAL search_path TO '+legacy);
    await client.query('CREATE TABLE products(slug text UNIQUE,data jsonb,published_data jsonb,revision integer DEFAULT 1,updated_at timestamptz)');
    await client.query('CREATE TABLE site_settings(key text,draft jsonb,published jsonb,revision integer DEFAULT 1,updated_at timestamptz)');
    await client.query("INSERT INTO products(slug,data,published_data) VALUES('crison-im-veis','{\"slug\":\"crison-im-veis\",\"name\":\"X\"}',NULL)");
    await client.query("INSERT INTO site_settings(key,draft,published) VALUES('content',$1,$2)",[JSON.stringify({seoTitle:'Editado',seoDescription:''}),JSON.stringify({seoTitle:'AXIS',seoDescription:'Experiências digitais premium para marcas modernas.'})]);
    await client.query(sql);await client.query(sql);
    const product=(await client.query('SELECT * FROM products')).rows[0];
    assert.equal(product.slug,'crison-imoveis');assert.deepEqual(product.data,{slug:'crison-imoveis',name:'X'});assert.equal(product.published_data,null);assert.equal(product.revision,2);
    const content=(await client.query('SELECT * FROM site_settings')).rows[0];
    assert.deepEqual(content.draft,{seoTitle:'Editado',seoDescription:''});assert.deepEqual(content.published,{seoTitle:DEFAULT_SEO_TITLE,seoDescription:DEFAULT_SEO_DESCRIPTION});
  }finally{await client.query('ROLLBACK');client.release();}
});
test('authentication migration retires old secrets and sessions while preserving passwords and orders',async()=>{
  const client=await control.connect();const legacy=schema+'_legacy';
  try{
    await client.query('BEGIN');await client.query('CREATE SCHEMA '+legacy);await client.query('SET LOCAL search_path TO '+legacy);
    for(const file of ['001_commerce.sql','002_remote_transactions.sql','003_refund_reconciliation.sql','004_content_media.sql'])await client.query(readFileSync('db/migrations/'+file,'utf8'));
    const passwordHash=(await query('SELECT password_hash FROM administrators WHERE id=$1',[adminId])).rows[0].password_hash;
    await client.query("INSERT INTO administrators(id,email,password_hash,totp_secret,last_totp_counter) VALUES($1,'legacy@example.invalid',$2,'retired-synthetic-placeholder',100)",[adminId,passwordHash]);
    await client.query("INSERT INTO sessions(token_hash,administrator_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[hash('legacy-session'),adminId]);
    const customer=randomUUID();const order=randomUUID();await client.query("INSERT INTO customers(id,email) VALUES($1,'legacy-customer@example.invalid')",[customer]);
    await client.query("INSERT INTO orders(id,customer_id,idempotency_key,request_hash,access_hash,amount,currency) VALUES($1,$2,$3,'synthetic','synthetic',1999,'BRL')",[order,customer,randomUUID()]);
    await client.query(readFileSync('db/migrations/005_password_only_admin.sql','utf8'));
    const account=(await client.query('SELECT * FROM administrators')).rows[0];assert.equal(account.password_hash,passwordHash);assert.equal(account.active,true);assert.equal(account.totp_secret,null);assert.equal(Number(account.last_totp_counter),-1);
    assert.ok((await client.query('SELECT revoked_at FROM sessions')).rows[0].revoked_at);assert.equal((await client.query('SELECT amount FROM orders WHERE id=$1',[order])).rows[0].amount,1999);
  }finally{await client.query('ROLLBACK');client.release();}
});
test('seed preserves all four existing destinations',async()=>{const state=await publicState();assert.equal(state?.products.length,4);assert.deepEqual(state?.products.map(row=>row.data.href).sort(),['/astock','/axisclipes','https://crisonimoveis.vercel.app','https://pizza-fire.vercel.app'].sort());});
test('password policy rejects weak, repeated, short and common passwords',()=>{for(const value of ['short','aaaaaaaaaaaaaaa','abcabcabcabcabcabc','password1234567890','12345678901234567890'])assert.equal(passwordSchema.safeParse(value).success,false,value);
  assert.equal(passwordSchema.safeParse('Zebra#294').success,false,'9 characters');
  assert.equal(passwordSchema.safeParse('Zebra#2947').success,true,'10 characters');
});
test('scrypt verifies only the correct password and uses independent salts',async()=>{const left=await hashPassword(password);const right=await hashPassword(password);assert.notEqual(left,right);assert.equal(await verifyPassword(password,left),true);assert.equal(await verifyPassword('wrong',left),false);});
test('protected recovery payloads use authenticated encryption with randomized IVs',()=>{const encrypted=encrypt('synthetic');assert.equal(decrypt(encrypted),'synthetic');assert.notEqual(encrypted,encrypt('synthetic'));const bytes=Buffer.from(encrypted,'base64');bytes[14]^=1;assert.throws(()=>decrypt(bytes.toString('base64')));});
test('admin API refuses every unauthenticated section',async()=>{for(const path of ['session','dashboard','products','settings','media','orders','payments','audit','versions']){const response=await adminGET(request('/api/admin/'+path,undefined,''),context(path));assert.equal(response.status,401,path);assert.match(response.headers.get('cache-control')||'',/no-store/);}});
test('admin mutation cannot change data without a session',async()=>{const before=(await query('SELECT count(*) FROM products')).rows[0].count;const response=await adminPOST(request('/api/admin/products',{},''),context('products'));assert.equal(response.status,401);assert.equal((await query('SELECT count(*) FROM products')).rows[0].count,before);});
test('login accepts email and password and rejects incorrect or unknown credentials',async()=>{await assert.rejects(()=>login(request('/api/admin/login',{}),{email:'owner@example.invalid',password:'incorrect'}));await assert.rejects(()=>login(request('/api/admin/login',{}),{email:'unknown@example.invalid',password}));rawSession=await login(request('/api/admin/login',{}),{email:'owner@example.invalid',password});assert.equal((await authorize(request('/api/admin/session'))).id,adminId);});
test('inactive administrators cannot log in',async()=>{await query('UPDATE administrators SET active=false WHERE id=$1',[adminId]);try{await assert.rejects(()=>login(request('/api/admin/login',{}),{email:'owner@example.invalid',password}));}finally{await query('UPDATE administrators SET active=true WHERE id=$1',[adminId]);}});
test('valid legacy password hashes upgrade together with their password history',async()=>{const id=randomUUID();const salt=randomBytes(16).toString('hex');const legacy='scrypt$'+salt+'$'+scryptSync(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024}).toString('hex');await query("INSERT INTO administrators(id,email,password_hash) VALUES($1,'legacy-strong@example.invalid',$2)",[id,legacy]);await query('INSERT INTO password_history(administrator_id,password_hash) VALUES($1,$2)',[id,legacy]);const raw=await login(request('/api/admin/login',{}),{email:'legacy-strong@example.invalid',password});assert.equal((await authorize(request('/api/admin/session',undefined,raw))).id,id);const updated=(await query('SELECT password_hash FROM administrators WHERE id=$1',[id])).rows[0].password_hash;assert.match(updated,/^scrypt-v1\$/);assert.equal((await query('SELECT password_hash FROM password_history WHERE administrator_id=$1',[id])).rows[0].password_hash,updated);});
test('legacy weak passwords require explicit recovery and cannot create a session',async()=>{const id=randomUUID();const value='aaaaaaaaaaaaaaa';const salt=randomBytes(16).toString('hex');const legacy='scrypt$'+salt+'$'+scryptSync(value,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024}).toString('hex');await query("INSERT INTO administrators(id,email,password_hash) VALUES($1,'legacy-weak@example.invalid',$2)",[id,legacy]);await assert.rejects(()=>login(request('/api/admin/login',{}),{email:'legacy-weak@example.invalid',password:'incorrect'}),error=>error instanceof HttpError&&error.status===401);await assert.rejects(()=>login(request('/api/admin/login',{}),{email:'legacy-weak@example.invalid',password:value}),error=>error instanceof HttpError&&error.status===428);assert.equal((await query('SELECT 1 FROM sessions WHERE administrator_id=$1',[id])).rowCount,0);});
test('session cookie is HttpOnly and SameSite Strict',()=>{assert.match(sessionCookie(rawSession),/HttpOnly; SameSite=Strict/);assert.equal(sessionCookie(rawSession).includes('Max-Age=28800'),true);});
test('CSRF and cross-origin mutations are denied',async()=>{const forged=new Request('http://127.0.0.1:3417/api/admin/products',{method:'POST',headers:{Cookie:`${cookieName}=${rawSession}`,Origin:'https://attacker.invalid'}});await assert.rejects(()=>authorize(forged,true));const missing=new Request('http://127.0.0.1:3417/api/admin/products',{method:'POST',headers:{Cookie:`${cookieName}=${rawSession}`,Origin:process.env.SITE_URL!}});await assert.rejects(()=>authorize(missing,true));assert.throws(()=>originCheck(forged));});
test('expired and revoked sessions are denied',async()=>{for(const condition of ["expires_at=now()-interval '1 second'","revoked_at=now()"]){const raw=randomBytes(32).toString('base64url');await query("INSERT INTO sessions(token_hash,administrator_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[hash(raw),adminId]);await query(`UPDATE sessions SET ${condition} WHERE token_hash=$1`,[hash(raw)]);await assert.rejects(()=>authorize(request('/api/admin/session',undefined,raw)));}});
test('sensitive operations require recent reauthentication',async()=>{await query("UPDATE sessions SET authenticated_at=now()-interval '6 minutes' WHERE token_hash=$1",[hash(rawSession)]);await assert.rejects(()=>authorize(request('/api/admin/refund',{}),true,true));await query('UPDATE sessions SET authenticated_at=now() WHERE token_hash=$1',[hash(rawSession)]);});
test('password reauthentication rejects a wrong password and renews a live session',async()=>{await query("UPDATE sessions SET authenticated_at=now()-interval '6 minutes' WHERE token_hash=$1",[hash(rawSession)]);await assert.rejects(()=>reauthenticate(request('/api/admin/reauth',{}),{password:'incorrect'}));await assert.rejects(()=>authorize(request('/api/admin/refund',{}),true,true));await reauthenticate(request('/api/admin/reauth',{}),{password});assert.equal((await authorize(request('/api/admin/refund',{}),true,true)).id,adminId);});
test('reauthentication cannot restore a session revoked during password verification',async()=>{
  let selected!:()=>void;const barrier=new Promise<void>(resolve=>{selected=resolve;});
  const original=database().query.bind(database()) as (config:QueryConfig)=>Promise<QueryResult>;
  const observer=mock.method(database(),'query',(config:QueryConfig)=>{const pending=original(config);return config.text.includes('SELECT * FROM administrators WHERE id')?pending.then(result=>{selected();return result;}):pending;});
  try{const attempt=reauthenticate(request('/api/admin/reauth',{}),{password});await barrier;await query('UPDATE sessions SET revoked_at=now() WHERE token_hash=$1',[hash(rawSession)]);await assert.rejects(()=>attempt);await assert.rejects(()=>authorize(request('/api/admin/session')));}
  finally{observer.mock.restore();await query('UPDATE sessions SET revoked_at=NULL WHERE token_hash=$1',[hash(rawSession)]);}
});
test('persistent rate limiting is atomic under concurrent requests',async()=>{const key=randomUUID();const results=await Promise.allSettled(Array.from({length:8},()=>rateLimit(key,3,60)));assert.equal(results.filter(v=>v.status==='fulfilled').length,3);assert.equal(results.filter(v=>v.status==='rejected').length,5);});
test('password guessing is limited by the actual login endpoint',async()=>{const email='guessing-'+randomUUID()+'@example.invalid';for(let i=0;i<8;i++)await assert.rejects(()=>login(request('/api/admin/login',{}),{email,password:'incorrect'}),error=>error instanceof HttpError&&error.status===401);await assert.rejects(()=>login(request('/api/admin/login',{}),{email,password:'incorrect'}),error=>error instanceof HttpError&&error.status===429);});
test('stream limits reject missing or forged Content-Length',async()=>{const req=new Request('http://localhost',{method:'POST',body:'x'.repeat(100)});await assert.rejects(()=>bodyBytes(req,20));});
test('draft edits do not leak to the public catalog',async()=>{const row=(await query('SELECT * FROM products WHERE id=$1',[productId])).rows[0];await saveProduct(adminId,{...row.data,name:'Synthetic draft'},productId,row.revision,false);assert.equal((await publicState())?.products.find(row=>row.id===productId)?.data.name,'ASTOCK');});
test('publication is live without rebuild, with optimistic concurrency',async()=>{const row=(await query('SELECT * FROM products WHERE id=$1',[productId])).rows[0];await saveProduct(adminId,{...row.data,name:'ASTOCK'},productId,row.revision,true);await assert.rejects(()=>saveProduct(adminId,row.data,productId,row.revision,true));assert.equal((await publicState())?.products.find(row=>row.id===productId)?.data.name,'ASTOCK');});
test('duplicate creates a new unpublished product and archive removes public visibility',async()=>{const row=(await query('SELECT * FROM products WHERE id=$1',[productId])).rows[0];await productAction(adminId,productId,'duplicate',row.revision);const copy=(await query("SELECT * FROM products WHERE data->>'name' LIKE '%cópia%'")).rows[0];assert.equal(copy.published_data,null);await productAction(adminId,copy.id,'archive',copy.revision);assert.equal((await query('SELECT archived_at FROM products WHERE id=$1',[copy.id])).rows[0].archived_at instanceof Date,true);});
test('SQL injection values remain data and original slugs are immutable',async()=>{const row=(await query('SELECT * FROM products WHERE id=$1',[productId])).rows[0];await saveProduct(adminId,{...row.data,name:"Synthetic'; DROP TABLE orders; --"},productId,row.revision,false);assert.ok((await query('SELECT count(*) FROM orders')).rows);await assert.rejects(()=>saveProduct(adminId,{...product,slug:'other'},productId,row.revision+1,false));});
test('dangerous URLs and mass assignment are rejected',()=>{assert.equal(productSchema.safeParse({...product,image:'javascript:alert(1)'}).success,false);assert.equal(productSchema.safeParse({...product,price:0,admin:true}).success,false);assert.equal(productSchema.safeParse({...product,image:'//attacker.invalid/x'}).success,false);});
test('publishing references to deleted media is rejected',async()=>{const row=(await query('SELECT * FROM products WHERE id=$1',[productId])).rows[0];await assert.rejects(()=>saveProduct(adminId,{...product,image:'/api/media/'+randomUUID()},productId,row.revision,true));});
test('CMS publication preserves structure and allows restoration from revisions',async()=>{const row=(await query("SELECT * FROM site_settings WHERE key='content'")).rows[0];await assert.rejects(()=>saveSettings(adminId,'content',{...row.draft,translations:{}},row.revision,true));const next=structuredClone(row.draft);next.banner='Synthetic banner';await saveSettings(adminId,'content',next,row.revision,false);assert.equal((await publicState())?.settings.content.banner,'');await saveSettings(adminId,'content',next,row.revision+1,true);assert.equal((await publicState())?.settings.content.banner,'Synthetic banner');assert.ok((await query("SELECT * FROM revisions WHERE resource='settings'")).rowCount);});
test('image validation re-encodes safe images and rejects corrupt, spoofed and executable content',async()=>{const bytes=await sharp({create:{width:8,height:8,channels:3,background:'#225588'}}).png().toBuffer();const valid=await validateMedia(bytes,'test.png','image/png');assert.equal(valid.mime,'image/webp');for(const [name,mime,body] of [['test.exe','application/octet-stream',Buffer.from('MZ synthetic')],['test.jpg','image/jpeg',bytes],['test.png','image/png',Buffer.from('broken')]] as const)await assert.rejects(()=>validateMedia(body,name,mime));});
test('empty MP4 containers and corrupt WebM cannot be uploaded',async()=>{const box=(name:string,payload=Buffer.alloc(0))=>{const header=Buffer.alloc(8);header.writeUInt32BE(8+payload.length);header.write(name,4);return Buffer.concat([header,payload]);};const corrupt=Buffer.concat([box('ftyp',Buffer.from('isom\x00\x00\x00\x00isom')),box('mdat'),box('moov')]);await assert.rejects(()=>validateMedia(corrupt,'corrupt.mp4','video/mp4'));await assert.rejects(()=>validateMedia(Buffer.from('webm garbage'),'bad.webm','video/webm'));});
test('storage fails closed without credentials and traversal is rejected',async()=>{await assert.rejects(()=>signedObject('installers/../private'));await assert.rejects(()=>signedObject('installers/synthetic.exe'));});
test('money conversion preserves exact centavos and rejects excess precision',()=>{assert.equal(cents('19.99'),1999);assert.equal(cents(10),1000);assert.throws(()=>cents('1.001'));assert.throws(()=>cents(-1));});
for(const [from,to,valid] of [['pending','approved',true],['pending','refunded',true],['pending','chargeback',true],['approved','pending',false],['refunded','approved',false],['chargeback','approved',false],['disputed','approved',true]] as const)test(`state machine ${from} to ${to}: ${valid}`,()=>assert.equal(canTransition(from,to),valid));

async function fixture(provider:'stripe'|'mercadopago'='stripe'){
  const id=randomUUID();const paymentId=randomUUID();const customer=(await query('INSERT INTO customers(id,email) VALUES($1,$2) RETURNING id',[randomUUID(),randomUUID()+'@example.invalid'])).rows[0];
  await query('INSERT INTO orders(id,customer_id,idempotency_key,request_hash,access_hash,amount,currency) VALUES($1,$2,$3,\'synthetic\',$4,1999,\'BRL\')',[id,customer.id,randomUUID(),hash(orderToken(id))]);
  await query('INSERT INTO order_items(order_id,product_id,name,amount,snapshot) VALUES($1,$2,\'Synthetic item\',1999,$3)',[id,productId,JSON.stringify(product)]);
  await query('INSERT INTO payments(id,order_id,provider,amount) VALUES($1,$2,$3,1999)',[paymentId,id,provider]);
  const verified:VerifiedPayment={provider,paymentId,remoteId:provider==='stripe'?'cs_'+randomUUID():String(Date.now())+randomBytes(3).toString('hex'),orderId:id,amount:1999,currency:'BRL',status:'approved',refunded:0,live:false,account:provider==='stripe'?process.env.STRIPE_ACCOUNT_ID!:process.env.MERCADOPAGO_COLLECTOR_ID!};return {id,paymentId,verified};
}
test('forged amount, currency, merchant and environment never grant downloads',async()=>{const f=await fixture();for(const value of [{amount:1},{currency:'USD'},{account:'other'},{live:true}])await assert.rejects(()=>applyVerifiedPayment({...f.verified,...value},randomUUID(),'synthetic'));assert.equal((await query('SELECT 1 FROM entitlements WHERE order_id=$1',[f.id])).rowCount,0);});
test('concurrent duplicate notifications issue exactly one entitlement and one email',async()=>{const f=await fixture();await Promise.all(Array.from({length:6},()=>applyVerifiedPayment(f.verified,'same-event','synthetic')));assert.equal((await query('SELECT 1 FROM entitlements WHERE order_id=$1',[f.id])).rowCount,1);assert.equal((await query('SELECT 1 FROM email_outbox WHERE payload->>\'orderId\'=$1',[f.id])).rowCount,1);});
test('out-of-order failure cannot regress an approved order',async()=>{const f=await fixture();await applyVerifiedPayment(f.verified,randomUUID(),'synthetic');await applyVerifiedPayment({...f.verified,status:'pending'},randomUUID(),'synthetic');assert.equal((await query('SELECT status FROM orders WHERE id=$1',[f.id])).rows[0].status,'approved');});
test('first observed full refund and chargeback are recorded without delivery',async()=>{for(const status of ['refunded','chargeback','disputed'] as const){const f=await fixture();await applyVerifiedPayment({...f.verified,status,refunded:status==='refunded'?1999:0},randomUUID(),'synthetic');assert.equal((await query('SELECT status FROM orders WHERE id=$1',[f.id])).rows[0].status,status);assert.equal((await query('SELECT 1 FROM entitlements WHERE order_id=$1',[f.id])).rowCount,0);}});
test('first observed partial refund grants the same remaining access as an approved then partial payment',async()=>{const f=await fixture();await applyVerifiedPayment({...f.verified,status:'partially_refunded',refunded:500},randomUUID(),'synthetic');assert.equal((await query('SELECT 1 FROM entitlements WHERE order_id=$1 AND revoked_at IS NULL',[f.id])).rowCount,1);});
test('Mercado Pago rejected attempt can be followed by a different approved transaction',async()=>{const f=await fixture('mercadopago');await applyVerifiedPayment({...f.verified,status:'declined'},randomUUID(),'synthetic');await applyVerifiedPayment({...f.verified,remoteId:'new-'+randomUUID()},randomUUID(),'synthetic');assert.equal((await query('SELECT status FROM orders WHERE id=$1',[f.id])).rows[0].status,'approved');assert.equal((await query('SELECT 1 FROM remote_transactions WHERE payment_id=$1',[f.paymentId])).rowCount,2);});
test('additional charges on same provider and across providers never duplicate delivery',async()=>{const f=await fixture('mercadopago');await applyVerifiedPayment(f.verified,randomUUID(),'synthetic');assert.equal((await applyVerifiedPayment({...f.verified,remoteId:'extra-'+randomUUID()},randomUUID(),'synthetic')).additionalPayment,true);const second=randomUUID();await query("INSERT INTO payments(id,order_id,provider,amount) VALUES($1,$2,'stripe',1999)",[second,f.id]);assert.equal((await applyVerifiedPayment({...f.verified,provider:'stripe',paymentId:second,remoteId:'cs_'+randomUUID(),account:process.env.STRIPE_ACCOUNT_ID!},randomUUID(),'synthetic')).additionalPayment,true);assert.equal((await query('SELECT 1 FROM entitlements WHERE order_id=$1',[f.id])).rowCount,1);assert.equal((await query('SELECT 1 FROM remote_transactions WHERE additional_charge=true AND payment_id IN ($1,$2)',[f.paymentId,second])).rowCount,2);});
test('provider reads are serialized before state application',async()=>{const f=await fixture();let active=0;let maximum=0;let call=0;const inspect=async()=>{maximum=Math.max(maximum,++active);const status=call++===0?'approved':'disputed';await new Promise(resolve=>setTimeout(resolve,30));active--;return {...f.verified,status} as VerifiedPayment;};await Promise.all([reconcilePayment('stripe',f.verified.remoteId,randomUUID(),'synthetic',inspect),reconcilePayment('stripe',f.verified.remoteId,randomUUID(),'synthetic',inspect)]);assert.equal(maximum,1);assert.equal((await query('SELECT status FROM orders WHERE id=$1',[f.id])).rows[0].status,'disputed');assert.ok((await query('SELECT revoked_at FROM entitlements WHERE order_id=$1',[f.id])).rows[0].revoked_at);});
test('duplicate verified notifications do not repeat provider API reads',async()=>{const f=await fixture();let reads=0;const inspect=async()=>{reads++;return f.verified;};const event=randomUUID();await Promise.all(Array.from({length:4},()=>reconcilePayment('stripe',f.verified.remoteId,event,'synthetic',inspect)));assert.equal(reads,1);});
test('financial snapshots survive product price changes and products with sales are archived',async()=>{const f=await fixture();const row=(await query('SELECT * FROM products WHERE id=$1',[productId])).rows[0];await saveProduct(adminId,{...product,price:5000},productId,row.revision,false);assert.equal((await query('SELECT amount FROM order_items WHERE order_id=$1',[f.id])).rows[0].amount,1999);await productAction(adminId,productId,'delete',row.revision+1);assert.ok((await query('SELECT archived_at FROM products WHERE id=$1',[productId])).rows[0].archived_at);await query('UPDATE products SET archived_at=NULL WHERE id=$1',[productId]);});
test('buyer order ID alone and unpaid downloads never authorize access',async()=>{const f=await fixture();await assert.rejects(()=>verifyOrderAccess(request('/api/orders/'+f.id),f.id));const access=new Request('http://localhost',{headers:{Authorization:'Bearer '+orderToken(f.id)}});assert.equal((await verifyOrderAccess(access,f.id)).id,f.id);await assert.rejects(()=>authorizeDownload(access,f.id,randomUUID()));const other=await fixture();await assert.rejects(()=>verifyOrderAccess(access,other.id));});
test('tampered frontend price is rejected before any financial operation',async()=>{await assert.rejects(()=>startCheckout(request('/api/checkout',{}),{productId,provider:'stripe',email:'buyer@example.invalid',idempotencyKey:randomUUID(),price:1}));});
test('checkout is blocked before provider calls when delivery or email recovery is unconfigured',async()=>{let called=false;await assert.rejects(()=>checkoutService(request('/api/checkout',{}),{productId,provider:'stripe',email:'synthetic@example.invalid',idempotencyKey:randomUUID()},async()=>{called=true;throw new Error('Must not reach provider');},()=>false));assert.equal(called,false);});
async function paidProduct(){
  const data={...product,name:'Synthetic paid product',slug:'synthetic-'+randomUUID(),mode:'paid' as const,price:1999,available:true,providers:['stripe' as const],href:''};
  const saved=await saveProduct(adminId,data,undefined,undefined,true);
  await query("INSERT INTO product_versions(id,product_id,version,object_key,sha256,available) VALUES($1,$2,'synthetic','installers/synthetic.exe',$3,true)",[randomUUID(),saved.id,'a'.repeat(64)]);
  await query(`UPDATE site_settings SET published=jsonb_set(published,'{stripe,enabled}','true') WHERE key='payments'`);
  return saved.id;
}
test('checkout computes stored price and repeated requests reuse one hosted checkout',async()=>{
  const id=await paidProduct();const input={productId:id,provider:'stripe',email:'synthetic@example.invalid',idempotencyKey:randomUUID()};let calls=0;
  const create:Parameters<typeof startCheckout>[2]=async(_provider,order)=>{calls++;assert.equal(order.amount,1999);return {remoteId:'cs_'+order.paymentId,checkoutId:'cs_'+order.paymentId,url:'https://checkout.stripe.com/synthetic'};};
  const first=await startCheckout(request('/api/checkout',{}),input,create);const second=await startCheckout(request('/api/checkout',{}),input,create);
  assert.equal(first.orderId,second.orderId);assert.equal(calls,1);
});
test('webhook arriving before checkout response cannot be overwritten',async()=>{
  const id=await paidProduct();const result=await startCheckout(request('/api/checkout',{}),{productId:id,provider:'stripe',email:'synthetic@example.invalid',idempotencyKey:randomUUID()},async(_provider,order)=>{
    const remote='cs_'+order.paymentId;
    await applyVerifiedPayment({provider:'stripe',paymentId:order.paymentId,orderId:order.id,remoteId:remote,amount:order.amount,currency:'BRL',status:'approved',refunded:0,live:false,account:process.env.STRIPE_ACCOUNT_ID!},randomUUID(),'synthetic');
    return {remoteId:remote,checkoutId:remote,url:'https://checkout.stripe.com/synthetic'};
  });
  assert.equal((await query('SELECT status FROM payments WHERE order_id=$1',[result.orderId])).rows[0].status,'approved');
});
test('concurrent clicks create at most one external checkout',async()=>{
  const id=await paidProduct();const input={productId:id,provider:'stripe',email:'synthetic@example.invalid',idempotencyKey:randomUUID()};let calls=0;
  const create:Parameters<typeof startCheckout>[2]=async(_provider,order)=>{calls++;await new Promise(resolve=>setTimeout(resolve,50));return {remoteId:'cs_'+order.paymentId,checkoutId:'cs_'+order.paymentId,url:'https://checkout.stripe.com/synthetic'};};
  const results=await Promise.allSettled([startCheckout(request('/api/checkout',{}),input,create),startCheckout(request('/api/checkout',{}),input,create)]);
  assert.equal(calls,1);assert.equal(results.filter(v=>v.status==='fulfilled').length,1);
});
test('provider timeout is marked uncertain and is never blindly retried',async()=>{
  const id=await paidProduct();const input={productId:id,provider:'stripe',email:'synthetic@example.invalid',idempotencyKey:randomUUID()};let calls=0;
  const create:Parameters<typeof startCheckout>[2]=async()=>{calls++;throw new Error('Synthetic timeout');};
  await assert.rejects(()=>startCheckout(request('/api/checkout',{}),input,create));await assert.rejects(()=>startCheckout(request('/api/checkout',{}),input,create));assert.equal(calls,1);
  assert.equal((await query('SELECT p.status FROM payments p JOIN orders o ON o.id=p.order_id WHERE o.idempotency_key=$1',[input.idempotencyKey])).rows[0].status,'uncertain');
});
test('unpaid or excessive refunds are rejected before provider calls',async()=>{const f=await fixture();await assert.rejects(()=>requestRefund(adminId,f.paymentId,1999,randomUUID()));await applyVerifiedPayment(f.verified,randomUUID(),'synthetic');await assert.rejects(()=>requestRefund(adminId,f.paymentId,2000,randomUUID()));});
test('simultaneous refunds reserve the balance and repeated idempotency keys never resend',async()=>{
  const f=await fixture();await applyVerifiedPayment(f.verified,randomUUID(),'synthetic');const key=randomUUID();let calls=0;
  const refund:Parameters<typeof requestRefund>[4]=async()=>{calls++;await new Promise(resolve=>setTimeout(resolve,30));return {id:'synthetic-refund',status:'succeeded'};};
  const reconcile:Parameters<typeof requestRefund>[5]=async()=>({status:'approved'});
  const keys=[key,randomUUID()];const results=await Promise.allSettled(keys.map(value=>requestRefund(adminId,f.paymentId,1500,value,refund,reconcile)));
  assert.equal(results.filter(v=>v.status==='fulfilled').length,1);const winningKey=keys[results.findIndex(value=>value.status==='fulfilled')];
  await requestRefund(adminId,f.paymentId,1500,winningKey,refund,reconcile);assert.equal(calls,1);
});
test('external refunds plus internal reservations cannot overbook refundable balance',async()=>{
  const f=await fixture();await applyVerifiedPayment({...f.verified,status:'partially_refunded',refunded:499},randomUUID(),'synthetic');
  await query("INSERT INTO refunds(id,payment_id,idempotency_key,amount,administrator_id) VALUES($1,$2,$3,1000,$4)",[randomUUID(),f.paymentId,randomUUID(),adminId]);
  await assert.rejects(()=>requestRefund(adminId,f.paymentId,501,randomUUID()));
});
test('confirmed refund identities release reservations without double-counting completed refunds',async()=>{
  const f=await fixture();await applyVerifiedPayment(f.verified,randomUUID(),'synthetic');
  await query("INSERT INTO refunds(id,payment_id,idempotency_key,amount,administrator_id,remote_id,status) VALUES($1,$2,$3,500,$4,'synthetic-confirmed','succeeded')",[randomUUID(),f.paymentId,randomUUID(),adminId]);
  await applyVerifiedPayment({...f.verified,status:'partially_refunded',refunded:500,confirmedRefunds:['synthetic-confirmed']},randomUUID(),'synthetic');
  assert.equal((await query("SELECT reconciled FROM refunds WHERE payment_id=$1",[f.paymentId])).rows[0].reconciled,true);
});
test('dashboard period boundaries use the Sao Paulo business date',async()=>{
  const product=await saveProduct(adminId,{...(await query('SELECT data FROM products WHERE id=$1',[productId])).rows[0].data,slug:'period-'+randomUUID(),name:'Synthetic period product'},undefined,undefined,false);
  for(const timestamp of ['2026-12-04T02:59:59Z','2026-12-04T03:00:00Z','2026-12-05T02:59:59Z']){const order=await fixture();await query('UPDATE order_items SET product_id=$1 WHERE order_id=$2',[product.id,order.id]);await query('UPDATE orders SET created_at=$1 WHERE id=$2',[timestamp,order.id]);}
  const response=await adminGET(request('/api/admin/dashboard?from=2026-12-04&to=2026-12-04&product='+product.id),context('dashboard'));assert.equal(response.status,200);const data=await response.json();assert.equal(data.orders,2);assert.deepEqual(data.sales.map((row:{day:string;orders:number})=>({day:row.day,orders:row.orders})),[{day:'2026-12-04',orders:2}]);
});
test('invalid Mercado Pago signatures never trigger provider lookup',()=>{assert.throws(()=>verifyMercadoSignature(new Request('http://localhost',{headers:{'x-signature':'ts=1,v1=bad','x-request-id':'synthetic'}}),'123'));});
test('recovery tokens expire and are consumed atomically once',async()=>{const customer=(await query('SELECT id FROM customers LIMIT 1')).rows[0];const raw=randomBytes(32).toString('base64url');await query("INSERT INTO access_recovery(token_hash,customer_id,expires_at) VALUES($1,$2,now()+interval '1 minute')",[hash(raw),customer.id]);const outcomes=await Promise.allSettled([consumeRecovery(raw),consumeRecovery(raw)]);assert.equal(outcomes.filter(v=>v.status==='fulfilled').length,1);const expired=randomBytes(32).toString('base64url');await query("INSERT INTO access_recovery(token_hash,customer_id,expires_at) VALUES($1,$2,now()-interval '1 second')",[hash(expired),customer.id]);await assert.rejects(()=>consumeRecovery(expired));});
test('maintenance and live payments remain blocked without explicit configuration',async()=>{assert.throws(()=>verifyCron(new Request('http://localhost')));process.env.PAYMENT_ENV='live';assert.equal(paymentConfiguration('stripe').ready,false);process.env.PAYMENT_ENV='sandbox';assert.deepEqual(await sendOutbox(),{sent:0,blocked:true});});
test('Mercado Pago refuses production credentials/accounts in sandbox and test accounts in live mode',()=>{const original=process.env.MERCADOPAGO_ACCESS_TOKEN;process.env.MERCADOPAGO_ACCESS_TOKEN='APP_USR-synthetic-not-real';assert.throws(()=>validateMercadoEnvironment([]));assert.doesNotThrow(()=>validateMercadoEnvironment(['test_user']));process.env.PAYMENT_ENV='live';assert.throws(()=>validateMercadoEnvironment(['test_user']));process.env.PAYMENT_ENV='sandbox';process.env.MERCADOPAGO_ACCESS_TOKEN=original;});
test('email worker defers external I/O when execution budget is exhausted',async()=>{
  process.env.RESEND_API_KEY='synthetic-not-used';process.env.EMAIL_FROM='synthetic@example.invalid';const fetch=mock.method(globalThis,'fetch',()=>Promise.reject(new Error('No network allowed')));
  try{assert.deepEqual(await sendOutbox(5,Date.now()-1),{sent:0,blocked:false});assert.equal(fetch.mock.callCount(),0);}finally{fetch.mock.restore();delete process.env.RESEND_API_KEY;delete process.env.EMAIL_FROM;}
});
test('confirmed purchase email is delivered once by the post-response flush and survives provider failures',async()=>{
  await query('UPDATE email_outbox SET sent_at=now() WHERE sent_at IS NULL');
  process.env.RESEND_API_KEY='synthetic-not-used';process.env.EMAIL_FROM='synthetic@example.invalid';let available=false;const sent:{to:string[];text:string}[]=[];
  const fetch=mock.method(globalThis,'fetch',async(_url:unknown,init?:RequestInit)=>{if(!available)return new Response('{}',{status:500});sent.push(JSON.parse(String(init?.body)));return new Response('{}',{status:200});});
  try{
    const f=await fixture();await applyVerifiedPayment(f.verified,randomUUID(),'synthetic');
    const row=async()=>(await query("SELECT * FROM email_outbox WHERE recipient=(SELECT c.email FROM customers c JOIN orders o ON o.customer_id=c.id WHERE o.id=$1)",[f.id])).rows[0];
    await flushOutbox();assert.equal((await row()).sent_at,null);assert.equal((await row()).attempts,1);
    assert.equal((await query('SELECT status FROM orders WHERE id=$1',[f.id])).rows[0].status,'approved');
    available=true;await query('UPDATE email_outbox SET next_attempt_at=now() WHERE id=$1',[(await row()).id]);
    await Promise.all([flushOutbox(),flushOutbox()]);await flushOutbox();
    assert.ok((await row()).sent_at);assert.equal(sent.length,1);assert.deepEqual(sent[0].to,[(await row()).recipient]);assert.match(sent[0].text,new RegExp('/compra/'+f.id));
  }finally{fetch.mock.restore();delete process.env.RESEND_API_KEY;delete process.env.EMAIL_FROM;}
});
test('audit is append-only and transactions roll back on interruption',async()=>{await assert.rejects(()=>query('DELETE FROM audit_logs'));await assert.rejects(()=>transaction(async client=>{await query("INSERT INTO customers(id,email) VALUES($1,'rollback@example.invalid')",[randomUUID()],client);throw new Error('synthetic interruption');}));assert.equal((await query("SELECT 1 FROM customers WHERE email='rollback@example.invalid'")).rowCount,0);});
test('database outage returns a private generic failure without claiming success',async()=>{
  const failure=mock.method(database(),'query',()=>Promise.reject(new Error('synthetic database outage')));
  try{const response=await adminGET(request('/api/admin/dashboard'),context('dashboard'));assert.equal(response.status,503);assert.match(response.headers.get('cache-control')||'',/no-store/);assert.equal((await response.text()).includes('synthetic database outage'),false);}finally{failure.mock.restore();}
});
test('password recovery racing with login prevents old credentials from creating a new session',async()=>{
  const row=(await query('SELECT * FROM administrators WHERE id=$1',[adminId])).rows[0];const changed=await hashPassword('Another synthetic recovery phrase #2026');
  let selected!:()=>void;const barrier=new Promise<void>(resolve=>{selected=resolve;});
  const original=database().query.bind(database()) as (config:QueryConfig)=>Promise<QueryResult>;
  const observer=mock.method(database(),'query',(config:QueryConfig)=>{const pending=original(config);return config.text.includes('SELECT * FROM administrators WHERE email')?pending.then(result=>{selected();return result;}):pending;});
  try{
    const attempt=login(request('/api/admin/login',{}),{email:'owner@example.invalid',password});
    await barrier;await query('UPDATE administrators SET password_hash=$1 WHERE id=$2',[changed,adminId]);await assert.rejects(()=>attempt);
  }finally{observer.mock.restore();await query('UPDATE administrators SET password_hash=$1 WHERE id=$2',[row.password_hash,adminId]);}
});
test('password recovery racing with reauthentication rejects the old password',async()=>{
  const row=(await query('SELECT password_hash FROM administrators WHERE id=$1',[adminId])).rows[0];const changed=await hashPassword('Another synthetic replacement phrase #2026');
  let selected!:()=>void;const barrier=new Promise<void>(resolve=>{selected=resolve;});
  const original=database().query.bind(database()) as (config:QueryConfig)=>Promise<QueryResult>;
  const observer=mock.method(database(),'query',(config:QueryConfig)=>{const pending=original(config);return config.text.includes('SELECT * FROM administrators WHERE id')?pending.then(result=>{selected();return result;}):pending;});
  try{const attempt=reauthenticate(request('/api/admin/reauth',{}),{password});await barrier;await query('UPDATE administrators SET password_hash=$1 WHERE id=$2',[changed,adminId]);await assert.rejects(()=>attempt,error=>error instanceof HttpError&&error.status===401);}
  finally{observer.mock.restore();await query('UPDATE administrators SET password_hash=$1 WHERE id=$2',[row.password_hash,adminId]);}
});
test('transaction deadline rolls back and releases its connection safely',async()=>{
  let inserted=false;
  await assert.rejects(()=>transaction(async client=>{await query("INSERT INTO customers(id,email) VALUES($1,'deadline@example.invalid')",[randomUUID()],client);inserted=true;await new Promise(resolve=>setTimeout(resolve,250));await query('SELECT 1',[],client);},Date.now()+200));
  assert.equal(inserted,true);
  assert.equal((await query("SELECT 1 FROM customers WHERE email='deadline@example.invalid'")).rowCount,0);
  assert.equal((await query('SELECT 1 AS healthy')).rows[0].healthy,1);
});
test('backup can be restored into a second isolated PostgreSQL schema',async()=>{const restored=schema+'_restore';const dump=execFileSync('docker',['exec','axis-site-commerce-dev','pg_dump','-U','axis_site','-d','axis_site','--schema='+schema,'--no-owner','--no-privileges','--inserts'],{encoding:'utf8',maxBuffer:16*1024*1024});const sql=dump.replaceAll(schema,restored).split('\n').filter(line=>!line.startsWith('\\')).join('\n');try{await control.query(sql);const counts=await control.query(`SELECT (SELECT count(*) FROM ${schema}.orders)=(SELECT count(*) FROM ${restored}.orders) AS equal`);assert.equal(counts.rows[0].equal,true);}finally{await control.query(`DROP SCHEMA IF EXISTS ${restored} CASCADE`);}});
