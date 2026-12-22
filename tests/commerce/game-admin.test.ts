// Painel admin do minijogo com banco real (PostgreSQL local, schema isolado e descartável).
// Cobre: autorização, CSRF, senha recente para ligar/desligar, validação, edição
// concorrente, regra "nunca ligado sem prêmio sorteável", histórico preservado e auditoria.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { Pool } from 'pg';
import { database, query } from '../../src/server/db';
import { hashPassword, sign } from '../../src/server/security';
import { login, cookieName } from '../../src/server/auth';
import { GET as adminGET, POST as adminPOST } from '../../app/api/admin/[...path]/route';
import { GET as gameGET, POST as gamePOST } from '../../app/api/game/route';

const source = process.env.DATABASE_URL!;
const sourceUrl = new URL(source);
if (!['127.0.0.1', 'localhost'].includes(sourceUrl.hostname)) throw new Error('Tests require a local isolated database.');
const schema = 'axis_gadm_' + randomBytes(6).toString('hex');
const control = new Pool({ connectionString: source });
sourceUrl.searchParams.set('options', '-c search_path=' + schema);
process.env.DATABASE_URL = sourceUrl.href;
process.env.SITE_URL = 'http://127.0.0.1:3417';
process.env.AXIS_SECRET = randomBytes(32).toString('base64');

const site = process.env.SITE_URL;
const password = 'Synthetic local test phrase #2026';
let raw = '';

const adminRequest = (path: string, body?: object, options: { session?: string; csrf?: boolean; origin?: string } = {}) => {
  const session = options.session ?? raw;
  return new Request(`${site}/api/admin/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Origin: options.origin ?? site,
      'Content-Type': 'application/json',
      Cookie: `${cookieName}=${session}`,
      'X-CSRF-Token': options.csrf === false || !session ? '' : sign('csrf:' + session),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
};
const context = (path: string) => ({ params: Promise.resolve({ path: path.split('/') }) });
async function get(path: string, options = {}) {
  const response = await adminGET(adminRequest(path, undefined, options), context(path));
  return { status: response.status, data: await response.json() };
}
async function post(path: string, body: object, options = {}) {
  const response = await adminPOST(adminRequest(path, body, options), context(path));
  return { status: response.status, data: await response.json() };
}
const state = async () => (await get('game')).data;
const prize = (overrides: object = {}) => ({ label: '10% de desconto', percent: 10, weight: 1, validDays: 7, color: '#22D3EE', active: true, ...overrides });
const publicState = async (cookie = '') => (await gameGET(new Request(site + '/api/game', { headers: { Cookie: cookie } }))).json();

before(async () => {
  await control.query(`CREATE SCHEMA ${schema}`);
  execFileSync(process.execPath, ['--import', 'tsx', 'scripts/database.ts', 'migrate'], { env: process.env, stdio: 'pipe' });
  execFileSync(process.execPath, ['--import', 'tsx', 'scripts/database.ts', 'seed'], { env: process.env, stdio: 'pipe' });
  await query('INSERT INTO administrators(id,email,password_hash) VALUES($1,$2,$3)', [randomUUID(), 'owner@example.invalid', await hashPassword(password)]);
  raw = await login(new Request(site + '/api/admin/login', { method: 'POST', headers: { Origin: site } }), { email: 'owner@example.invalid', password });
});
after(async () => {
  await database().end();
  await control.query(`DROP SCHEMA ${schema} CASCADE`);
  await control.end();
});

test('game admin requires a session, CSRF and the site origin', async () => {
  assert.equal((await get('game', { session: '' })).status, 401);
  assert.equal((await post('game-prize', prize(), { session: '' })).status, 401);
  assert.equal((await post('game-prize', prize(), { csrf: false })).status, 403);
  assert.equal((await post('game-prize', prize(), { origin: 'https://evil.example' })).status, 403);
  assert.equal((await query('SELECT count(*)::int AS n FROM game_prizes')).rows[0].n, 0);
});

test('initial state is off, empty and counts real data only', async () => {
  const data = await state();
  assert.equal(data.enabled, false);
  assert.deepEqual(data.prizes, []);
  assert.deepEqual(data.stats, { plays: 0, playsWeek: 0, claimed: 0, claimExpired: 0, usedInPurchases: 0, discountGiven: '0' });
  assert.match(data.version, /^\d+$/);
});

test('the game cannot be turned on without a drawable prize', async () => {
  const data = await state();
  const result = await post('game-settings', { enabled: true, version: data.version });
  assert.equal(result.status, 409);
  assert.equal((await state()).enabled, false);
});

test('invalid prizes and unknown fields are rejected without writing', async () => {
  for (const body of [prize({ percent: 95 }), prize({ percent: 0 }), prize({ label: '   ' }), prize({ label: 'x'.repeat(61) }), prize({ weight: -1 }),
    prize({ validDays: 0 }), prize({ color: 'red' }), prize({ percent: 10.5 }), { ...prize(), extra: true }, prize({ id: randomUUID() })]) {
    const result = await post('game-prize', body);
    assert.ok([400, 404].includes(result.status), JSON.stringify(body) + ' → ' + result.status);
  }
  assert.equal((await query('SELECT count(*)::int AS n FROM game_prizes')).rows[0].n, 0);
});

test('create prizes, turn the game on and the public site shows them without weights', async () => {
  assert.equal((await post('game-prize', prize({ label: '  5% de desconto ', percent: 5, weight: 3 }))).status, 200);
  assert.equal((await post('game-prize', prize({ label: '15% de desconto', percent: 15, weight: 1, color: '#f59e0b' }))).status, 200);
  const data = await state();
  assert.equal(data.prizes.length, 2);
  assert.equal(data.prizes[0].label, '5% de desconto', 'label is trimmed');
  assert.equal(data.prizes.find((p: { percent: number }) => p.percent === 15).color, '#f59e0b');
  const on = await post('game-settings', { enabled: true, version: data.version });
  assert.equal(on.status, 200);
  const shown = await publicState();
  assert.equal(shown.enabled, true);
  assert.deepEqual(shown.prizes.map((p: { percent: number }) => p.percent), [5, 15]);
  assert.ok(shown.prizes.every((p: object) => !('weight' in p)));
});

test('turning the game on or off needs a password confirmed in the last 5 minutes', async () => {
  await query("UPDATE sessions SET authenticated_at=now()-interval '6 minutes'");
  const data = await state();
  const blocked = await post('game-settings', { enabled: false, version: data.version });
  assert.equal(blocked.status, 428);
  assert.equal((await state()).enabled, true);
  // Editar prêmio continua permitido com a sessão normal.
  const target = data.prizes[0];
  assert.equal((await post('game-prize', { ...prize({ label: target.label, percent: target.percent, weight: 4, color: target.color }), id: target.id, version: target.version })).status, 200);
  assert.equal((await post('reauth', { password })).status, 200);
});

test('stale versions are refused (edit in another tab)', async () => {
  const data = await state();
  const target = data.prizes[0];
  const first = await post('game-prize', { ...prize({ label: 'Primeira aba', percent: target.percent, weight: target.weight }), id: target.id, version: target.version });
  assert.equal(first.status, 200);
  const second = await post('game-prize', { ...prize({ label: 'Segunda aba', percent: target.percent, weight: target.weight }), id: target.id, version: target.version });
  assert.equal(second.status, 409);
  assert.equal((await post('game-settings', { enabled: false, version: '1' })).status, 409);
  assert.equal((await post('game-prize-delete', { id: target.id, version: target.version })).status, 409);
  assert.equal((await state()).prizes.find((p: { id: string }) => p.id === target.id).label, 'Primeira aba');
});

test('while on, the last drawable prize cannot be deactivated, zeroed or deleted', async () => {
  let data = await state();
  const [keep, other] = data.prizes;
  // Desativa um: ainda sobra outro sorteável.
  assert.equal((await post('game-prize', { ...prize({ label: other.label, percent: other.percent, weight: other.weight, active: false }), id: other.id, version: other.version })).status, 200);
  data = await state();
  const last = data.prizes.find((p: { id: string }) => p.id === keep.id);
  for (const change of [{ active: false }, { weight: 0 }]) {
    const result = await post('game-prize', { ...prize({ label: last.label, percent: last.percent, weight: last.weight, ...change }), id: last.id, version: last.version });
    assert.equal(result.status, 409, JSON.stringify(change));
  }
  assert.equal((await post('game-prize-delete', { id: last.id, version: last.version })).status, 409);
  assert.equal((await publicState()).enabled, true);
});

test('concurrent deactivation of the last two drawable prizes leaves exactly one', async () => {
  let data = await state();
  const inactive = data.prizes.find((p: { active: boolean }) => !p.active);
  assert.equal((await post('game-prize', { ...prize({ label: inactive.label, percent: inactive.percent, weight: 2, active: true }), id: inactive.id, version: inactive.version })).status, 200);
  data = await state();
  const results = await Promise.all(data.prizes.map((p: { id: string; version: string; label: string; percent: number; weight: number }) =>
    post('game-prize', { ...prize({ label: p.label, percent: p.percent, weight: p.weight, active: false }), id: p.id, version: p.version })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await query('SELECT count(*)::int AS n FROM game_prizes WHERE active AND weight > 0')).rows[0].n, 1);
});

test('played prizes keep history: cannot be deleted, edits do not change past results', async () => {
  const player = await gameGET(new Request(site + '/api/game'));
  const cookie = player.headers.getSetCookie().map((line) => line.split(';')[0]).join('; ');
  const played = await gamePOST(new Request(site + '/api/game', { method: 'POST', headers: { Origin: site, 'Content-Type': 'application/json', Cookie: cookie }, body: '{}' }));
  assert.equal(played.status, 200);
  const won = (await played.json()).prize;
  let data = await state();
  assert.equal(data.stats.plays, 1);
  assert.equal(data.stats.playsWeek, 1);
  const target = data.prizes.find((p: { id: string }) => p.id === won.id);
  assert.equal(target.plays, 1);
  assert.equal((await post('game-prize-delete', { id: target.id, version: target.version })).status, 409);
  // Outro prêmio sorteável para poder mudar este à vontade.
  assert.equal((await post('game-prize', prize({ label: 'Reserva', percent: 7 }))).status, 200);
  data = await state();
  const fresh = data.prizes.find((p: { id: string }) => p.id === won.id);
  assert.equal((await post('game-prize', { ...prize({ label: 'Renomeado', percent: 50, weight: fresh.weight }), id: fresh.id, version: fresh.version })).status, 200);
  const snapshot = (await query('SELECT prize_snapshot FROM game_plays WHERE prize_id=$1', [won.id])).rows[0].prize_snapshot;
  assert.equal(snapshot.percent, won.percent);
  assert.equal(snapshot.label, won.label);
});

test('an unplayed prize can be deleted; every change is audited', async () => {
  const data = await state();
  const spare = data.prizes.find((p: { label: string }) => p.label === 'Reserva');
  assert.equal((await post('game-prize-delete', { id: spare.id, version: spare.version })).status, 200);
  assert.equal((await state()).prizes.some((p: { id: string }) => p.id === spare.id), false);
  const actions = (await query("SELECT action FROM audit_logs WHERE action LIKE 'game.%'")).rows.map((row) => row.action);
  for (const action of ['game.enabled', 'game.prize_created', 'game.prize_updated', 'game.prize_deleted']) assert.ok(actions.includes(action), action);
});

// Jogada gravada direto no banco, com ou sem resgate e compra, para conferir os números do painel.
async function syntheticPlay(prizeId: string, options: { expired?: boolean; purchase?: { status: string; discountAmount: number } } = {}) {
  const playId = randomUUID();
  const customer = options.purchase ? (await query('INSERT INTO customers(id,email) VALUES($1,$2) RETURNING id', [randomUUID(), randomUUID() + '@example.invalid'])).rows[0].id : null;
  await query(`INSERT INTO game_plays(id,player_hash,prize_id,prize_snapshot,claim_hash,claim_expires_at,claimed_by,claimed_at)
    VALUES($1,$2,$3,$4,$5, now() + $6 * interval '1 hour', $7, CASE WHEN $7::uuid IS NULL THEN NULL ELSE now() END)`,
    [playId, randomBytes(16).toString('hex'), prizeId, JSON.stringify({ label: 'x', percent: 10, validDays: 7, color: '#22d3ee' }), randomBytes(16).toString('hex'), options.expired ? -1 : 1, customer]);
  if (!options.purchase || !customer) return;
  const orderId = randomUUID(); const paymentId = randomUUID();
  const product = (await query("SELECT id FROM products WHERE slug='astock'")).rows[0].id;
  const amount = 1999 - options.purchase.discountAmount;
  await query(`INSERT INTO orders(id,customer_id,idempotency_key,request_hash,access_hash,status,amount,currency,refunded_amount)
    VALUES($1,$2,$3,'synthetic','synthetic',$4,$5,'BRL',$6)`, [orderId, customer, randomUUID(), options.purchase.status, amount, options.purchase.status === 'refunded' ? amount : 0]);
  await query("INSERT INTO payments(id,order_id,provider,amount,status,paid_at) VALUES($1,$2,'stripe',$3,'approved',now())", [paymentId, orderId, amount]);
  await query('UPDATE orders SET settled_payment_id=$1 WHERE id=$2', [paymentId, orderId]);
  await query('INSERT INTO order_items(order_id,product_id,name,amount,snapshot) VALUES($1,$2,$3,$4,$5)',
    [orderId, product, 'Synthetic', amount, JSON.stringify({ gameDiscount: { id: randomUUID(), label: 'x', percent: 10, baseAmount: 1999, discountAmount: options.purchase.discountAmount } })]);
  await query("INSERT INTO customer_discounts(id,customer_id,play_id,label,percent,expires_at,used_order_id,used_at) VALUES($1,$2,$3,'x',10, now() + interval '7 days', $4, now())",
    [randomUUID(), customer, playId, orderId]);
}

test('stats count real plays, claims, expirations and paid discounts (refunds excluded)', async () => {
  const before = (await state()).stats;
  const prizeId = (await state()).prizes[0].id;
  await syntheticPlay(prizeId, { purchase: { status: 'approved', discountAmount: 200 } });
  await syntheticPlay(prizeId, { purchase: { status: 'refunded', discountAmount: 300 } });
  await syntheticPlay(prizeId, { expired: true });
  await syntheticPlay(prizeId);
  const after = (await state()).stats;
  assert.equal(after.plays - before.plays, 4);
  assert.equal(after.playsWeek - before.playsWeek, 4);
  assert.equal(after.claimed - before.claimed, 2);
  assert.equal(after.claimExpired - before.claimExpired, 1);
  assert.equal(after.usedInPurchases - before.usedInPurchases, 1, 'refunded purchase is not counted');
  assert.equal(Number(after.discountGiven) - Number(before.discountGiven), 200, 'only the paid, non-refunded discount, in cents');
  const recent = (await state()).recent;
  assert.ok(recent.length >= 1 && recent.every((row: { day: string; plays: number }) => /^\d{4}-\d{2}-\d{2}$/.test(row.day) && row.plays > 0));
});

test('a prize deleted while plays are in flight never breaks a play', async () => {
  assert.equal((await post('game-prize', prize({ label: 'Disputado', percent: 33, weight: 1000 }))).status, 200);
  const contested = (await state()).prizes.find((p: { label: string }) => p.label === 'Disputado');
  const devices = await Promise.all(Array.from({ length: 8 }, async () => {
    const response = await gameGET(new Request(site + '/api/game'));
    return response.headers.getSetCookie().map((line) => line.split(';')[0]).join('; ');
  }));
  const plays = devices.map((cookie) => gamePOST(new Request(site + '/api/game', { method: 'POST', headers: { Origin: site, 'Content-Type': 'application/json', Cookie: cookie }, body: '{}' })));
  const removal = post('game-prize-delete', { id: contested.id, version: contested.version });
  const [deleted, ...responses] = await Promise.all([removal, ...plays]);
  assert.ok([200, 409].includes(deleted.status), 'delete: ' + deleted.status);
  assert.deepEqual(responses.map((r) => r.status), Array(8).fill(200), 'every play succeeds');
  const used = (await query('SELECT count(*)::int AS n FROM game_plays WHERE prize_id=$1', [contested.id])).rows[0].n;
  const exists = (await query('SELECT 1 FROM game_prizes WHERE id=$1', [contested.id])).rowCount;
  if (deleted.status === 200) { assert.equal(used, 0); assert.equal(exists, 0); }
  else { assert.ok(used > 0); assert.equal(exists, 1); }
});

test('turning the game off hides it on the public site', async () => {
  const data = await state();
  assert.equal((await post('game-settings', { enabled: false, version: data.version })).status, 200);
  const shown = await publicState();
  assert.equal(shown.enabled, false);
  assert.deepEqual(shown.prizes, []);
  const actions = (await query("SELECT action FROM audit_logs WHERE action='game.disabled'")).rowCount;
  assert.equal(actions, 1);
});
