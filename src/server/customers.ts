import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { databaseConfigured, query, transaction } from './db';
import { equal, hash, HttpError, rateLimit, requestIdentity, sign, token } from './security';
import { claimCookie, claimToken } from './game';

// ============================================================================
// LOGIN DE CLIENTE COM GOOGLE (OpenID Connect, fluxo de código com PKCE)
// - state, nonce e verificador PKCE ficam num cookie assinado de 10 minutos;
// - o código é trocado no servidor, direto com o Google (TLS), e o id_token é
//   conferido: emissor, público, validade, nonce e e-mail verificado;
// - a sessão do cliente é um token aleatório; o banco guarda só o hash.
// Variáveis: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SITE_URL, AXIS_SECRET.
// ============================================================================

export const customerCookie = 'axis_customer';
const oauthCookie = 'axis_oauth';
const sessionDays = 30;
const authorizeUrl = 'https://accounts.google.com/o/oauth2/v2/auth';
const tokenUrl = 'https://oauth2.googleapis.com/token';
const issuers = ['https://accounts.google.com', 'accounts.google.com'];

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.SITE_URL && databaseConfigured());
}

const secure = () => (process.env.SITE_URL?.startsWith('https:') ? '; Secure' : '');
export const cookie = (name: string, value: string, maxAge: number) =>
  `${name}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure()}`;
export const clearCookie = (name: string) => cookie(name, '', 0);

function readCookie(request: Request, name: string) {
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return undefined;
}

const base64url = (value: Buffer | string) => Buffer.from(value).toString('base64url');
const redirectUri = () => new URL('/api/auth/google/callback', process.env.SITE_URL).toString();

// Só caminhos internos conhecidos; nunca outro domínio.
export function safeNext(value: string | null | undefined) {
  if (!value || !/^\/(?!\/)[A-Za-z0-9/_-]{0,80}$/.test(value)) return '/';
  return value;
}

const oauthState = z.object({ state: z.string(), nonce: z.string(), verifier: z.string(), next: z.string(), exp: z.number() }).strict();

export function startGoogleLogin(request: Request) {
  if (!googleConfigured()) throw new HttpError(503, 'Login com Google ainda não configurado.');
  const next = safeNext(new URL(request.url).searchParams.get('next'));
  const data = { state: token(), nonce: token(), verifier: token(), next, exp: Date.now() + 10 * 60 * 1000 };
  const payload = base64url(JSON.stringify(data));
  const challenge = base64url(createHash('sha256').update(data.verifier).digest());
  const url = new URL(authorizeUrl);
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri(), response_type: 'code', scope: 'openid email',
    state: data.state, nonce: data.nonce, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account',
  }).toString();
  return { url: url.toString(), cookie: cookie(oauthCookie, `${payload}.${sign('oauth:' + payload)}`, 600) };
}

function readOauthState(request: Request) {
  const raw = readCookie(request, oauthCookie);
  const [payload, signature] = raw?.split('.') ?? [];
  if (!payload || !signature || !equal(signature, sign('oauth:' + payload))) throw new HttpError(400, 'Login expirado. Tente novamente.');
  const data = oauthState.parse(JSON.parse(Buffer.from(payload, 'base64url').toString()));
  if (data.exp < Date.now()) throw new HttpError(400, 'Login expirado. Tente novamente.');
  return data;
}

const idClaims = z.object({
  iss: z.string(), aud: z.string(), sub: z.string().min(1).max(255), email: z.email().max(254),
  email_verified: z.boolean(), exp: z.number(), nonce: z.string(),
}).loose();

// O id_token chega direto do Google pelo canal do servidor (TLS), por isso as
// declarações são conferidas sem baixar chaves (OpenID Connect Core, 3.1.3.7).
export function verifyIdToken(idToken: string, nonce: string, now = Date.now()) {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new HttpError(400, 'Resposta do Google inválida.');
  const claims = idClaims.parse(JSON.parse(Buffer.from(parts[1], 'base64url').toString()));
  if (!issuers.includes(claims.iss) || claims.aud !== process.env.GOOGLE_CLIENT_ID) throw new HttpError(400, 'Resposta do Google inválida.');
  if (claims.exp * 1000 < now) throw new HttpError(400, 'Login expirado. Tente novamente.');
  if (!equal(claims.nonce, nonce)) throw new HttpError(400, 'Resposta do Google inválida.');
  if (!claims.email_verified) throw new HttpError(403, 'Use uma conta Google com e-mail verificado.');
  return { sub: claims.sub, email: claims.email.trim().toLowerCase() };
}

type Exchange = (body: URLSearchParams) => Promise<{ id_token?: string }>;
const exchangeWithGoogle: Exchange = async (body) => {
  const response = await fetch(tokenUrl, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new HttpError(502, 'Não foi possível confirmar o login com o Google.');
  return response.json();
};

export async function finishGoogleLogin(request: Request, exchange: Exchange = exchangeWithGoogle) {
  if (!googleConfigured()) throw new HttpError(503, 'Login com Google ainda não configurado.');
  await rateLimit('google-login:' + requestIdentity(request), 30, 3600);
  const params = new URL(request.url).searchParams;
  const saved = readOauthState(request);
  const state = params.get('state') || '';
  if (!equal(state, saved.state)) throw new HttpError(400, 'Login expirado. Tente novamente.');
  const code = params.get('code');
  if (!code || code.length > 512) throw new HttpError(400, 'Login cancelado.');
  const result = await exchange(new URLSearchParams({
    code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    redirect_uri: redirectUri(), grant_type: 'authorization_code', code_verifier: saved.verifier,
  }));
  if (!result.id_token) throw new HttpError(502, 'Não foi possível confirmar o login com o Google.');
  const identity = verifyIdToken(result.id_token, saved.nonce);
  const session = token();
  const prizeToken = claimToken(request);
  const outcome = await transaction(async (client) => {
    await query('SELECT pg_advisory_xact_lock(hashtext($1))', ['customer:' + identity.email], client);
    const bySub = (await query('SELECT id, email FROM customers WHERE google_sub=$1 FOR UPDATE', [identity.sub], client)).rows[0];
    let customerId: string;
    if (bySub) {
      customerId = bySub.id;
      // A conta Google trocou de e-mail: acompanha, desde que o novo e-mail não seja de outro cliente.
      if (bySub.email !== identity.email) {
        const taken = (await query('SELECT 1 FROM customers WHERE email=$1 AND id<>$2', [identity.email, customerId], client)).rowCount;
        if (taken) throw new HttpError(409, 'Este e-mail já está ligado a outro cliente.');
        await query('UPDATE customers SET email=$2 WHERE id=$1', [customerId, identity.email], client);
      }
    } else {
      // Mesmo e-mail de uma compra anterior: liga a conta Google a esse cliente.
      const row = (await query(
        `INSERT INTO customers(id,email,google_sub) VALUES($1,$2,$3)
         ON CONFLICT(email) DO UPDATE SET google_sub=COALESCE(customers.google_sub, EXCLUDED.google_sub)
         RETURNING id, google_sub`, [randomUUID(), identity.email, identity.sub], client)).rows[0];
      if (row.google_sub !== identity.sub) throw new HttpError(409, 'Este e-mail já está ligado a outra conta Google.');
      customerId = row.id;
    }
    await query(`INSERT INTO customer_sessions(id,customer_id,token_hash,expires_at) VALUES($1,$2,$3, now() + $4 * interval '1 day')`,
      [randomUUID(), customerId, hash('customer:' + session), sessionDays], client);
    const prize = prizeToken ? await claimPrize(client, customerId, prizeToken) : 'none';
    return { prize };
  });
  return {
    next: saved.next,
    prize: outcome.prize,
    cookies: [cookie(customerCookie, session, sessionDays * 86400), clearCookie(oauthCookie), ...(prizeToken ? [clearCookie(claimCookie)] : [])],
  };
}

type Client = Parameters<Parameters<typeof transaction>[0]>[0];
export type ClaimOutcome = 'claimed' | 'already' | 'expired' | 'none';

// Liga o prêmio sorteado à conta: uma vez por jogada e um prêmio por cliente.
export async function claimPrize(client: Client, customerId: string, prizeToken: string): Promise<ClaimOutcome> {
  // Trava o cliente: dois resgates ao mesmo tempo não passam juntos pela checagem.
  await query('SELECT 1 FROM customers WHERE id=$1 FOR UPDATE', [customerId], client);
  const play = (await query(
    'SELECT id, prize_snapshot, claim_expires_at, claimed_by FROM game_plays WHERE claim_hash=$1 FOR UPDATE',
    [hash('claim:' + prizeToken)], client)).rows[0];
  if (!play || !play.prize_snapshot) return 'none';
  if (play.claimed_by) return play.claimed_by === customerId ? 'claimed' : 'none';
  if (new Date(play.claim_expires_at).getTime() < Date.now()) return 'expired';
  if ((await query('SELECT 1 FROM game_plays WHERE claimed_by=$1', [customerId], client)).rowCount) return 'already';
  const snapshot = play.prize_snapshot as { label: string; percent: number; validDays: number };
  await query('UPDATE game_plays SET claimed_by=$2, claimed_at=now() WHERE id=$1', [play.id, customerId], client);
  await query(`INSERT INTO customer_discounts(id,customer_id,play_id,label,percent,expires_at)
    VALUES($1,$2,$3,$4,$5, now() + $6 * interval '1 day')`,
    [randomUUID(), customerId, play.id, snapshot.label, snapshot.percent, snapshot.validDays], client);
  return 'claimed';
}

export async function currentCustomer(request: Request) {
  return customerFromSession(readCookie(request, customerCookie));
}

// Também usado por páginas do servidor, que leem o cookie direto.
export async function customerFromSession(raw: string | undefined) {
  if (!databaseConfigured()) return null;
  if (!raw || !/^[A-Za-z0-9_-]{43}$/.test(raw)) return null;
  const row = (await query(
    `SELECT c.id, c.email FROM customer_sessions s JOIN customers c ON c.id=s.customer_id
     WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at > now()`, [hash('customer:' + raw)])).rows[0];
  return row ? { id: row.id as string, email: row.email as string } : null;
}

export async function activeDiscount(customerId: string) {
  const row = (await query(
    `SELECT label, percent, expires_at FROM customer_discounts
     WHERE customer_id=$1 AND used_order_id IS NULL AND expires_at > now() ORDER BY percent DESC, expires_at LIMIT 1`, [customerId])).rows[0];
  return row ? { label: row.label as string, percent: row.percent as number, expiresAt: (row.expires_at as Date).toISOString() } : null;
}

export async function logout(request: Request) {
  const raw = readCookie(request, customerCookie);
  if (raw && databaseConfigured()) await query('UPDATE customer_sessions SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL', [hash('customer:' + raw)]);
  return clearCookie(customerCookie);
}
