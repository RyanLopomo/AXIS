// Login do painel com Google, com banco real (PostgreSQL local, schema isolado).
// O endpoint de token do Google é simulado; nada sai da máquina.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { Pool } from 'pg';
import { database, query } from '../../src/server/db';
import { hashPassword, sign } from '../../src/server/security';
import { cookieName } from '../../src/server/auth';
import { setAdminGoogle } from '../../src/server/admin-google';
import { GET as adminGET, POST as adminPOST } from '../../app/api/admin/[...path]/route';
import { GET as callbackGET } from '../../app/api/admin/google/callback/route';
import { finishGoogleLogin } from '../../src/server/customers';

const source = process.env.DATABASE_URL!;
const sourceUrl = new URL(source);
if (!['127.0.0.1', 'localhost'].includes(sourceUrl.hostname)) throw new Error('Tests require a local isolated database.');
const schema = 'axis_goog_' + randomBytes(6).toString('hex');
const control = new Pool({ connectionString: source });
sourceUrl.searchParams.set('options', '-c search_path=' + schema);
process.env.DATABASE_URL = sourceUrl.href;
process.env.SITE_URL = 'http://127.0.0.1:3417';
process.env.AXIS_SECRET = randomBytes(32).toString('base64');
process.env.GOOGLE_CLIENT_ID = 'synthetic-client.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'synthetic-secret-no-network';

const site = process.env.SITE_URL;
const adminId = randomUUID();
const password = 'Synthetic local test phrase #2026';
const gmail = 'owner.synthetic@gmail.com';
type Identity = { sub: string; email: string; [claim: string]: unknown };
let answer: Identity | null = null; // identidade que o "Google" devolve
let exchanges = 0;
const realFetch = globalThis.fetch;

const context = (path: string) => ({ params: Promise.resolve({ path: path.split('/') }) });
const headers = (session = '', origin: string = site) => ({ Origin: origin, 'Content-Type': 'application/json', Cookie: session ? `${cookieName}=${session}` : '', 'X-CSRF-Token': session ? sign('csrf:' + session) : '' });
const post = (path: string, body: object, session = '', origin = site) =>
  adminPOST(new Request(`${site}/api/admin/${path}`, { method: 'POST', headers: headers(session, origin), body: JSON.stringify(body) }), context(path));
const get = (path: string, session = '') => adminGET(new Request(`${site}/api/admin/${path}`, { headers: headers(session) }), context(path));
const cookieFrom = (response: Response, name: string) =>
  response.headers.getSetCookie().find((line) => line.startsWith(name + '='))?.split(';')[0].slice(name.length + 1) ?? '';

async function start() {
  const response = await post('google-start', {});
  assert.equal(response.status, 200);
  const url = new URL((await response.json()).url);
  return { url, line: response.headers.getSetCookie()[0], cookie: cookieFrom(response, 'axis_admin_oauth') };
}
const back = (search: string, cookie: string) =>
  callbackGET(new Request(`${site}/api/admin/google/callback?${search}`, { headers: { Cookie: cookie ? 'axis_admin_oauth=' + cookie : '' } }));
let nonce = '';
async function enter(identity: Identity) {
  const started = await start();
  nonce = started.url.searchParams.get('nonce')!;
  answer = identity;
  const response = await back('code=synthetic&state=' + started.url.searchParams.get('state'), started.cookie);
  return { location: response.headers.get('location')!, session: cookieFrom(response, cookieName), response };
}
const row = async () => (await query('SELECT google_email, google_sub FROM administrators WHERE id=$1', [adminId])).rows[0];

before(async () => {
  await control.query(`CREATE SCHEMA ${schema}`);
  execFileSync(process.execPath, ['--import', 'tsx', 'scripts/database.ts', 'migrate'], { env: process.env, stdio: 'pipe' });
  await query('INSERT INTO administrators(id,email,password_hash) VALUES($1,$2,$3)', [adminId, 'owner@example.invalid', await hashPassword(password)]);
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    assert.equal(String(input), 'https://oauth2.googleapis.com/token', 'only the token endpoint is called');
    exchanges += 1;
    const claims = { iss: 'https://accounts.google.com', aud: process.env.GOOGLE_CLIENT_ID, email_verified: true, exp: Math.floor(Date.now() / 1000) + 300, nonce, ...answer };
    return Response.json({ id_token: ['{}', JSON.stringify(claims)].map((part) => Buffer.from(part).toString('base64url')).join('.') + '.signature' });
  }) as typeof fetch;
});
beforeEach(async () => {
  await query('DELETE FROM rate_limits');
  await query('UPDATE administrators SET active=true');
  await setAdminGoogle(adminId, gmail);
});
after(async () => {
  globalThis.fetch = realFetch;
  await database().end();
  await control.query(`DROP SCHEMA ${schema} CASCADE`);
  await control.end();
});

test('start needs the site origin and sends PKCE, state, nonce and a protected cookie', async () => {
  assert.equal((await post('google-start', {}, '', 'https://evil.example')).status, 403);
  const { url, line } = await start();
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('redirect_uri'), site + '/api/admin/google/callback');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.ok(url.searchParams.get('state') && url.searchParams.get('nonce') && url.searchParams.get('code_challenge'));
  assert.match(line, /HttpOnly; SameSite=Lax; Path=\/api\/admin\/google; Max-Age=600/);
  assert.deepEqual(await (await get('login-options')).json(), { google: true });
});

test('the authorized account enters, is pinned by sub and gets a strict session', async () => {
  const first = await enter({ sub: 'sub-owner', email: 'Owner.Synthetic@Gmail.com' });
  assert.equal(first.location, site + '/admin');
  assert.ok(first.response.headers.getSetCookie().some((line) => line.startsWith(cookieName) && /HttpOnly; SameSite=Strict/.test(line)));
  assert.equal(cookieFrom(first.response, 'axis_admin_oauth'), '', 'oauth cookie is cleared');
  assert.equal((await (await get('session', first.session)).json()).email, 'owner@example.invalid');
  assert.equal((await row()).google_sub, 'sub-owner');
  // Mesmo sub com outro e-mail continua entrando; mesmo e-mail com outro sub, não.
  assert.equal((await enter({ sub: 'sub-owner', email: 'renamed@gmail.com' })).location, site + '/admin');
  const impostor = await enter({ sub: 'sub-other', email: gmail });
  assert.equal(impostor.location, site + '/admin?google=recusado');
  assert.equal(impostor.session, '');
});

test('other accounts, unverified email and inactive administrators are refused', async () => {
  const count = async () => (await query('SELECT count(*)::int AS n FROM sessions WHERE revoked_at IS NULL')).rows[0].n;
  const admins = (await query('SELECT count(*)::int AS n FROM administrators')).rows[0].n;
  for (const identity of [{ sub: 'x', email: 'stranger@gmail.com' }, { sub: 'x', email: 'owner@example.invalid' }, { sub: 'x', email: gmail, email_verified: false }]) {
    assert.equal((await enter(identity)).location, site + '/admin?google=recusado');
  }
  await query('UPDATE administrators SET active=false');
  assert.equal((await enter({ sub: 'sub-owner', email: gmail })).location, site + '/admin?google=recusado');
  assert.equal((await row()).google_sub, null);
  assert.equal(await count(), 0);
  assert.equal((await query('SELECT count(*)::int AS n FROM administrators')).rows[0].n, admins, 'no account is created');
});

test('first link needs an address managed by Google', async () => {
  await setAdminGoogle(adminId, 'owner@company.example');
  assert.match((await enter({ sub: 'sub-c', email: 'owner@company.example' })).location, /recusado/);
  assert.match((await enter({ sub: 'sub-c', email: 'owner@company.example', hd: 'other.example' })).location, /recusado/);
  assert.equal((await enter({ sub: 'sub-c', email: 'owner@company.example', hd: 'company.example' })).location, site + '/admin');
});

test('an unused authorization expires, and Google attempts do not lock the password login', async () => {
  await query("UPDATE administrators SET google_link_until=now()-interval '1 second'");
  assert.match((await enter({ sub: 'sub-owner', email: gmail })).location, /recusado/);
  assert.equal((await row()).google_sub, null);
  for (let i = 0; i < 20; i += 1) await post('google-start', {});
  assert.equal((await post('google-start', {})).status, 429);
  assert.equal((await post('login', { email: 'owner@example.invalid', password })).status, 200);
});

test('forged, missing or expired state and a cancelled login never reach the token exchange', async () => {
  const started = await start();
  const state = started.url.searchParams.get('state');
  const before = exchanges;
  const [payload] = started.cookie.split('.');
  const old = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload, 'base64url').toString()), exp: Date.now() - 1 })).toString('base64url');
  for (const [search, cookie] of [
    ['code=x&state=other', started.cookie], ['code=x&state=' + state, ''], ['code=x&state=' + state, payload + '.forged'],
    ['code=x&state=' + state, payload + '.' + sign('oauth:' + payload)], // assinatura do login de cliente não serve
    ['code=x&state=' + state, old + '.' + sign('admin-oauth:' + old)], ['state=' + state, started.cookie],
  ]) assert.equal((await back(search, cookie)).headers.get('location'), site + '/admin?google=expirado');
  assert.equal((await back('error=access_denied&state=' + state, started.cookie)).headers.get('location'), site + '/admin?google=cancelado');
  assert.equal(exchanges, before);
  // E o cookie do painel não serve no login de cliente.
  await assert.rejects(() => finishGoogleLogin(new Request(site + '/x?code=x&state=' + state, { headers: { Cookie: 'axis_oauth=' + started.cookie } })));
});

test('wrong nonce or audience is refused', async () => {
  assert.match((await enter({ sub: 'sub-owner', email: gmail, nonce: 'other' })).location, /google=expirado/);
  assert.match((await enter({ sub: 'sub-owner', email: gmail, aud: 'other-client' })).location, /google=expirado/);
  assert.equal((await row()).google_sub, null);
});

test('a Google session must confirm the panel password before sensitive operations', async () => {
  const { session } = await enter({ sub: 'sub-owner', email: gmail });
  const version = (await (await get('game', session)).json()).version;
  assert.equal((await post('game-settings', { enabled: false, version }, session)).status, 428);
  assert.equal((await post('revoke-sessions', {}, session)).status, 428);
  assert.equal((await post('reauth', { password: 'wrong password here' }, session)).status, 401);
  assert.equal((await post('game-settings', { enabled: false, version }, session)).status, 428);
  assert.equal((await post('reauth', { password }, session)).status, 200);
  assert.equal((await post('game-settings', { enabled: false, version }, session)).status, 200);
});

test('changing or removing the account revokes sessions; password still works', async () => {
  const { session } = await enter({ sub: 'sub-owner', email: gmail });
  assert.equal((await get('session', session)).status, 200);
  await setAdminGoogle(adminId, null);
  assert.equal((await get('session', session)).status, 401);
  assert.deepEqual(await row(), { google_email: null, google_sub: null });
  assert.match((await enter({ sub: 'sub-owner', email: gmail })).location, /recusado/);
  assert.equal((await post('login', { email: 'owner@example.invalid', password })).status, 200);
});

test('attempts are limited, audited, and the button hides without configuration', async () => {
  let last = '';
  for (let i = 0; i < 21; i += 1) last = (await back('code=x&state=x', '')).headers.get('location')!;
  assert.equal(last, site + '/admin?google=limite');
  const actions = (await query("SELECT DISTINCT action FROM audit_logs")).rows.map((item) => item.action);
  for (const action of ['auth.google_authorized', 'auth.google_removed', 'auth.google_linked', 'auth.login', 'auth.failed']) assert.ok(actions.includes(action), action);
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  delete process.env.GOOGLE_CLIENT_SECRET;
  try {
    assert.deepEqual(await (await get('login-options')).json(), { google: false });
    assert.equal((await post('google-start', {})).status, 503);
  } finally { process.env.GOOGLE_CLIENT_SECRET = secret; }
});
