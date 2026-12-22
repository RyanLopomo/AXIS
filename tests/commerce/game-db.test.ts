// Fluxos do minijogo com banco real (PostgreSQL local, schema isolado e descartável).
// Cobre: jogada única por aparelho, 409, cookie do jogador emitido no GET, prêmio
// pendente, resgate (login Google simulado e conta já conectada) e o desconto no checkout.
// Requer DATABASE_URL apontando para um PostgreSQL local; nada sai da máquina.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { Pool } from 'pg';
import { database, query } from '../../src/server/db';
import { hashPassword } from '../../src/server/security';
import { saveProduct } from '../../src/server/catalog';
import { startCheckout, applyVerifiedPayment } from '../../src/server/orders';
import { startGoogleLogin, finishGoogleLogin, activeDiscount } from '../../src/server/customers';
import { GET as gameGET, POST as gamePOST } from '../../app/api/game/route';
import { POST as claimPOST } from '../../app/api/game/claim/route';

const source = process.env.DATABASE_URL!;
const sourceUrl = new URL(source);
if (!['127.0.0.1', 'localhost'].includes(sourceUrl.hostname)) throw new Error('Tests require a local isolated database.');
const schema = 'axis_game_' + randomBytes(6).toString('hex');
const control = new Pool({ connectionString: source });
sourceUrl.searchParams.set('options', '-c search_path=' + schema);
process.env.DATABASE_URL = sourceUrl.href;
process.env.SITE_URL = 'http://127.0.0.1:3417';
process.env.AXIS_SECRET = randomBytes(32).toString('base64');
process.env.PAYMENT_ENV = 'sandbox';
process.env.STRIPE_ACCOUNT_ID = 'acct_synthetic_only';
process.env.STRIPE_SECRET_KEY = 'sk_test_synthetic_no_network';
process.env.STRIPE_WEBHOOK_SECRET = 'synthetic-webhook-only';
process.env.COMMERCE_LEGAL_APPROVED = 'true';
process.env.GOOGLE_CLIENT_ID = 'synthetic-client.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET = 'synthetic-secret-no-network';

const site = process.env.SITE_URL;
const adminId = randomUUID();
const prizeIds = { five: randomUUID(), ten: randomUUID(), never: randomUUID() };

// Cookies "nome=valor" a partir do Set-Cookie de uma resposta.
function cookiesOf(response: Response) {
  const jar: Record<string, string> = {};
  for (const line of response.headers.getSetCookie()) {
    const [pair] = line.split(';');
    const [name, ...rest] = pair.split('=');
    jar[name] = rest.join('=');
  }
  return jar;
}
const header = (jar: Record<string, string>) => Object.entries(jar).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join('; ');
const request = (path: string, jar: Record<string, string> = {}, body?: object, origin: string | null = site) =>
  new Request(site + path, {
    method: body ? 'POST' : 'GET',
    headers: { ...(origin ? { Origin: origin } : {}), 'Content-Type': 'application/json', Cookie: header(jar) },
    body: body ? JSON.stringify(body) : undefined,
  });

// Um "aparelho" novo: o GET entrega o cookie do jogador.
async function newDevice() {
  const response = await gameGET(request('/api/game'));
  const jar = cookiesOf(response);
  return { jar, state: await response.json() };
}
async function play(jar: Record<string, string>, body: object = {}) {
  const response = await gamePOST(request('/api/game', jar, body));
  Object.assign(jar, cookiesOf(response));
  return { status: response.status, data: await response.json() };
}

// Login Google simulado: o id_token sintético volta pelo "canal do servidor".
async function googleLogin(jar: Record<string, string>, email: string, sub: string) {
  const start = startGoogleLogin(request('/api/auth/google/start?next=/astock'));
  const [pair] = start.cookie.split(';');
  const [name, ...rest] = pair.split('=');
  const value = rest.join('=');
  const state = JSON.parse(Buffer.from(value.split('.')[0], 'base64url').toString());
  const claims = { iss: 'https://accounts.google.com', aud: process.env.GOOGLE_CLIENT_ID, sub, email, email_verified: true, exp: Math.floor(Date.now() / 1000) + 300, nonce: state.nonce };
  const idToken = ['{"alg":"RS256"}', JSON.stringify(claims)].map((part) => Buffer.from(part).toString('base64url')).join('.') + '.signature';
  const callback = request(`/api/auth/google/callback?state=${state.state}&code=synthetic`, { ...jar, [name]: value });
  const result = await finishGoogleLogin(callback, async () => ({ id_token: idToken }));
  for (const line of result.cookies) {
    const [cookiePair] = line.split(';');
    const [cookieName, ...cookieRest] = cookiePair.split('=');
    jar[cookieName] = cookieRest.join('=');
  }
  return result.prize;
}

before(async () => {
  await control.query(`CREATE SCHEMA ${schema}`);
  execFileSync(process.execPath, ['--import', 'tsx', 'scripts/database.ts', 'migrate'], { env: process.env, stdio: 'pipe' });
  execFileSync(process.execPath, ['--import', 'tsx', 'scripts/database.ts', 'seed'], { env: process.env, stdio: 'pipe' });
  await query('INSERT INTO administrators(id,email,password_hash) VALUES($1,$2,$3)', [adminId, 'owner@example.invalid', await hashPassword('Synthetic local test phrase #2026')]);
});
after(async () => {
  await database().end();
  await control.query(`DROP SCHEMA ${schema} CASCADE`);
  await control.end();
});

test('game is off by default: no prizes, no player cookie', async () => {
  const { jar, state } = await newDevice();
  assert.equal(state.enabled, false);
  assert.deepEqual(state.prizes, []);
  assert.equal(jar.axis_player, undefined);
  const { status } = await play({});
  assert.notEqual(status, 200);
});

test('enabled game: GET issues an HttpOnly player cookie and never puts the token in the body', async () => {
  await query(`INSERT INTO game_prizes(id,label,discount_percent,weight,valid_days,color) VALUES
    ($1,'5% off',5,3,7,'#22d3ee'),($2,'10% off',10,1,7,'#a78bfa'),($3,'Nunca',90,0,7,'#f59e0b')`, [prizeIds.five, prizeIds.ten, prizeIds.never]);
  await query('UPDATE game_settings SET enabled=true');
  const response = await gameGET(request('/api/game'));
  const setCookie = response.headers.getSetCookie().find((line) => line.startsWith('axis_player='));
  assert.ok(setCookie, 'player cookie issued');
  assert.match(setCookie!, /HttpOnly; SameSite=Lax; Path=\//);
  const body = await response.json();
  assert.equal(body.enabled, true);
  assert.equal(body.newPlayer, undefined);
  assert.ok(!JSON.stringify(body).includes(cookiesOf(response).axis_player));
  // Prêmio com peso 0 nem aparece na lista pública (ninguém pode ganhá-lo).
  assert.deepEqual(body.prizes.map((prize: { percent: number }) => prize.percent).sort((a: number, b: number) => a - b), [5, 10]);
  assert.ok(body.prizes.every((prize: object) => !('weight' in prize)), 'weights are private');
  // Quem já tem cookie não recebe outro.
  const again = await gameGET(request('/api/game', cookiesOf(response)));
  assert.equal(again.headers.getSetCookie().some((line) => line.startsWith('axis_player=')), false);
});

test('play requires the site origin', async () => {
  const { jar } = await newDevice();
  for (const origin of ['https://evil.example', null]) {
    const response = await gamePOST(request('/api/game', jar, {}, origin));
    assert.equal(response.status, 403);
  }
  assert.equal((await query('SELECT count(*)::int AS n FROM game_plays')).rows[0].n, 0);
});

test('one play per device: the server draws, stores a snapshot and answers 409 afterwards', async () => {
  const { jar } = await newDevice();
  const first = await play(jar, { prizeId: prizeIds.never, percent: 90, result: 'win' });
  assert.equal(first.status, 200);
  assert.equal(first.data.result, 'win');
  assert.ok([5, 10].includes(first.data.prize.percent), 'prize comes from the server list with weight > 0');
  assert.ok(jar.axis_prize, 'claim cookie issued');
  const row = (await query('SELECT prize_id, prize_snapshot, claim_expires_at FROM game_plays')).rows[0];
  assert.equal(row.prize_id, first.data.prize.id);
  assert.equal(row.prize_snapshot.percent, first.data.prize.percent);
  const second = await play(jar);
  assert.equal(second.status, 409);
  assert.equal((await query('SELECT count(*)::int AS n FROM game_plays')).rows[0].n, 1);
  const state = await (await gameGET(request('/api/game', jar))).json();
  assert.equal(state.played, true);
  assert.equal(state.pending.prize.id, first.data.prize.id, 'pending prize is shown again on this device');
});

test('lost response: a retry from the same device gets 409, never a second prize', async () => {
  const { jar } = await newDevice();
  const before = (await query('SELECT count(*)::int AS n FROM game_plays')).rows[0].n;
  // A resposta da jogada "se perde": nenhum cookie dela chega ao navegador.
  await gamePOST(request('/api/game', { ...jar }, {}));
  const retry = await play(jar);
  assert.equal(retry.status, 409);
  assert.equal((await query('SELECT count(*)::int AS n FROM game_plays')).rows[0].n, before + 1);
});

test('concurrent plays from one device produce exactly one prize', async () => {
  const { jar } = await newDevice();
  const results = await Promise.all(Array.from({ length: 6 }, () => gamePOST(request('/api/game', jar, {}))));
  const statuses = results.map((response) => response.status).sort();
  assert.deepEqual(statuses, [200, 409, 409, 409, 409, 409]);
});

test('weight 0 prize is never drawn across many devices', async () => {
  const seen = new Set<number>();
  for (let i = 0; i < 25; i += 1) {
    const { jar } = await newDevice();
    const result = await play(jar);
    assert.equal(result.status, 200);
    seen.add(result.data.prize.percent);
  }
  assert.ok(!seen.has(90));
});

test('pending prize needs both the player and the claim cookie, unclaimed and not expired', async () => {
  const owner = await newDevice();
  await play(owner.jar);
  const other = await newDevice();
  const stolen = await (await gameGET(request('/api/game', { ...other.jar, axis_prize: owner.jar.axis_prize }))).json();
  assert.equal(stolen.pending, null, 'claim cookie alone does not reveal the prize on another device');
  await query("UPDATE game_plays SET claim_expires_at=now()-interval '1 second' WHERE claim_hash IS NOT NULL AND claimed_by IS NULL AND player_hash=(SELECT player_hash FROM game_plays ORDER BY created_at DESC LIMIT 1)");
  const expired = await (await gameGET(request('/api/game', owner.jar))).json();
  assert.equal(expired.pending, null);
});

test('Google login claims the pending prize once; the discount appears on the account', async () => {
  const { jar } = await newDevice();
  const won = await play(jar);
  const outcome = await googleLogin(jar, 'buyer-a@example.invalid', 'sub-a');
  assert.equal(outcome, 'claimed');
  const customer = (await query("SELECT id FROM customers WHERE email='buyer-a@example.invalid'")).rows[0];
  const discount = await activeDiscount(customer.id);
  assert.equal(discount?.percent, won.data.prize.percent);
  const state = await (await gameGET(request('/api/game', jar))).json();
  assert.equal(state.customer.email, 'buyer-a@example.invalid');
  assert.equal(state.discount.percent, won.data.prize.percent);
  assert.equal(state.pending, null, 'claimed prize is no longer pending');
});

test('claim route: connected customer, idempotent, one prize per customer, not transferable', async () => {
  const buyer = await newDevice();
  await googleLogin(buyer.jar, 'buyer-b@example.invalid', 'sub-b');
  await play(buyer.jar);
  const prizeCookie = buyer.jar.axis_prize;
  const first = await claimPOST(request('/api/game/claim', buyer.jar, {}));
  assert.equal((await first.json()).outcome, 'claimed');
  const again = await claimPOST(request('/api/game/claim', { ...buyer.jar, axis_prize: prizeCookie }, {}));
  assert.equal((await again.json()).outcome, 'claimed');
  const customer = (await query("SELECT id FROM customers WHERE email='buyer-b@example.invalid'")).rows[0];
  assert.equal((await query('SELECT count(*)::int AS n FROM customer_discounts WHERE customer_id=$1', [customer.id])).rows[0].n, 1);
  // Outra conta não leva o prêmio desta jogada.
  const thief = await newDevice();
  await googleLogin(thief.jar, 'thief@example.invalid', 'sub-t');
  const stolen = await claimPOST(request('/api/game/claim', { ...thief.jar, axis_prize: prizeCookie }, {}));
  assert.equal((await stolen.json()).outcome, 'none');
  // Mesmo cliente, segundo aparelho: só um prêmio por cliente.
  const second = await newDevice();
  second.jar.axis_customer = buyer.jar.axis_customer;
  await play(second.jar);
  const twice = await claimPOST(request('/api/game/claim', second.jar, {}));
  assert.equal((await twice.json()).outcome, 'already');
  // Sem login e de outra origem: recusado.
  assert.equal((await claimPOST(request('/api/game/claim', { axis_prize: prizeCookie }, {}))).status, 401);
  assert.equal((await claimPOST(request('/api/game/claim', buyer.jar, {}, 'https://evil.example'))).status, 403);
});

async function paidProduct() {
  const product = (await query("SELECT data FROM products WHERE slug='astock'")).rows[0].data;
  const data = { ...product, name: 'Synthetic paid product', slug: 'synthetic-' + randomUUID(), mode: 'paid' as const, price: 1999, available: true, providers: ['stripe' as const], href: '' };
  const saved = await saveProduct(adminId, data, undefined, undefined, true);
  await query("INSERT INTO product_versions(id,product_id,version,object_key,sha256,available) VALUES($1,$2,'synthetic','installers/synthetic.exe',$3,true)", [randomUUID(), saved.id, 'a'.repeat(64)]);
  await query("UPDATE site_settings SET published=jsonb_set(published,'{stripe,enabled}','true') WHERE key='payments'");
  return saved.id;
}

test('checkout applies the discount only for the account email, reserves it, releases on cancel and consumes on approval', async () => {
  const { jar } = await newDevice();
  const won = await play(jar);
  await googleLogin(jar, 'buyer-c@example.invalid', 'sub-c');
  const percent = won.data.prize.percent as number;
  const expected = 1999 - Math.round((1999 * percent) / 100);
  const productId = await paidProduct();
  const customer = (await query("SELECT id FROM customers WHERE email='buyer-c@example.invalid'")).rows[0];
  const orders: { id: string; paymentId: string; amount: number }[] = [];
  const create: Parameters<typeof startCheckout>[2] = async (_provider, order) => {
    orders.push({ id: order.id, paymentId: order.paymentId, amount: order.amount });
    return { remoteId: 'cs_' + order.paymentId, checkoutId: 'cs_' + order.paymentId, url: 'https://checkout.stripe.com/synthetic' };
  };
  const buy = (email: string, key = randomUUID()) => startCheckout(request('/api/checkout', jar, {}), { productId, provider: 'stripe', email, idempotencyKey: key }, create, () => true);

  // Outro e-mail: preço cheio, desconto intacto.
  await buy('someone-else@example.invalid');
  assert.equal(orders.at(-1)!.amount, 1999);
  assert.equal((await activeDiscount(customer.id))?.percent, percent);

  // E-mail da conta: preço com desconto, desconto reservado no pedido (não aparece mais como ativo).
  const key = randomUUID();
  await buy('buyer-c@example.invalid', key);
  const reservedOrder = orders.at(-1)!;
  assert.equal(reservedOrder.amount, expected);
  const snapshot = (await query('SELECT snapshot FROM order_items WHERE order_id=$1', [reservedOrder.id])).rows[0].snapshot;
  assert.equal(snapshot.gameDiscount.percent, percent);
  assert.equal(snapshot.gameDiscount.baseAmount, 1999);
  assert.equal(await activeDiscount(customer.id), null);

  // Mesmo pedido de novo (mesma chave): mesmo valor, sem segunda reserva.
  await buy('buyer-c@example.invalid', key);
  assert.equal((await query('SELECT amount FROM orders WHERE id=$1', [reservedOrder.id])).rows[0].amount, expected);

  // Outro pedido enquanto o desconto está reservado: preço cheio.
  await buy('buyer-c@example.invalid');
  assert.equal(orders.at(-1)!.amount, 1999);

  // Pagamento cancelado: o desconto volta para a conta.
  await applyVerifiedPayment({ provider: 'stripe', paymentId: reservedOrder.paymentId, orderId: reservedOrder.id, remoteId: 'cs_' + reservedOrder.paymentId, amount: expected, currency: 'BRL', status: 'cancelled', refunded: 0, live: false, account: process.env.STRIPE_ACCOUNT_ID! }, randomUUID(), 'synthetic');
  assert.equal((await activeDiscount(customer.id))?.percent, percent);

  // Nova compra com desconto e pagamento aprovado: o desconto é consumido.
  await buy('buyer-c@example.invalid');
  const paidOrder = orders.at(-1)!;
  assert.equal(paidOrder.amount, expected);
  await applyVerifiedPayment({ provider: 'stripe', paymentId: paidOrder.paymentId, orderId: paidOrder.id, remoteId: 'cs_' + paidOrder.paymentId, amount: expected, currency: 'BRL', status: 'approved', refunded: 0, live: false, account: process.env.STRIPE_ACCOUNT_ID! }, randomUUID(), 'synthetic');
  const used = (await query('SELECT used_order_id FROM customer_discounts WHERE customer_id=$1', [customer.id])).rows[0];
  assert.equal(used.used_order_id, paidOrder.id);
  assert.equal(await activeDiscount(customer.id), null);
  await buy('buyer-c@example.invalid');
  assert.equal(orders.at(-1)!.amount, 1999, 'discount is single-use');
});
