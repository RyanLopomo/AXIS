import { z } from 'zod';
import { query, transaction } from './db';
import { audit, equal, hash, HttpError, originCheck, rateLimit, requestIdentity, sign, token } from './security';
import { authorizationUrl, exchangeCode, exchangeWithGoogle, googleConfigured, readIdToken, type Exchange } from './google';

// ============================================================================
// LOGIN DO PAINEL COM GOOGLE
// - Só entra a conta autorizada pelo terminal (npm.cmd run admin:google). No
//   primeiro acesso, em até 1 hora, o identificador fixo do Google (sub) fica gravado; depois
//   disso só ele vale, não o e-mail.
// - Nenhuma conta administrativa é criada por aqui.
// - O Google não oferece reautenticação sob demanda. Por isso a sessão nasce sem
//   "identidade recente": operações sensíveis sempre pedem a senha do painel.
// - A senha segue como entrada reserva.
// ============================================================================

const oauthCookie = 'axis_admin_oauth';
const cookiePath = '/api/admin/google';
const redirectUri = () => new URL('/api/admin/google/callback', process.env.SITE_URL).toString();
const expired = () => new HttpError(400, 'Login expirado. Tente novamente.');
const refused = () => new HttpError(403, 'Esta conta Google não tem acesso ao painel.');

function oauthCookieHeader(value: string, maxAge: number) {
  const secure = process.env.SITE_URL?.startsWith('https:') ? '; Secure' : '';
  // Lax: o retorno do Google é uma navegação vinda de outro site.
  return `${oauthCookie}=${value}; HttpOnly; SameSite=Lax; Path=${cookiePath}; Max-Age=${maxAge}${secure}`;
}
export const clearOauthCookie = () => oauthCookieHeader('', 0);

const oauthState = z.object({ state: z.string(), nonce: z.string(), verifier: z.string(), exp: z.number() }).strict();

export async function startAdminGoogle(request: Request) {
  originCheck(request);
  if (!googleConfigured()) throw new HttpError(503, 'Login com Google ainda não configurado.');
  // Limite próprio: tentativas pelo Google não podem bloquear a entrada por senha.
  await rateLimit(`admin-google-start:ip:${requestIdentity(request)}`, 20, 900);
  const data = { state: token(), nonce: token(), verifier: token(), exp: Date.now() + 10 * 60 * 1000 };
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
  return { url: authorizationUrl(data, redirectUri()), cookie: oauthCookieHeader(`${payload}.${sign('admin-oauth:' + payload)}`, 600) };
}

function readState(request: Request) {
  const raw = request.headers.get('cookie')?.split(';').map((part) => part.trim()).find((part) => part.startsWith(oauthCookie + '='))?.slice(oauthCookie.length + 1);
  const [payload, signature] = raw?.split('.') ?? [];
  if (!payload || !signature || !equal(signature, sign('admin-oauth:' + payload))) throw expired();
  const data = oauthState.parse(JSON.parse(Buffer.from(payload, 'base64url').toString()));
  if (data.exp < Date.now()) throw expired();
  return data;
}

// Para o primeiro vínculo, o e-mail precisa ser de um endereço que o próprio Google
// administra (Gmail ou domínio Workspace). Um e-mail de terceiros usado numa conta
// Google pode ter mudado de dono depois da verificação.
const googleOwnsAddress = (email: string, hostedDomain?: string) =>
  email.endsWith('@gmail.com') || Boolean(hostedDomain && email.endsWith('@' + hostedDomain));

export async function finishAdminGoogle(request: Request, exchange: Exchange = exchangeWithGoogle) {
  if (!googleConfigured()) throw new HttpError(503, 'Login com Google ainda não configurado.');
  await rateLimit(`admin-google:ip:${requestIdentity(request)}`, 20, 900);
  const params = new URL(request.url).searchParams;
  const saved = readState(request);
  if (!equal(params.get('state') || '', saved.state)) throw expired();
  const code = params.get('code');
  if (!code || code.length > 512) throw new HttpError(400, 'Login cancelado.');
  const identity = readIdToken(await exchangeCode(code, saved.verifier, redirectUri(), exchange), saved.nonce);
  const raw = token();
  const entered = await transaction(async (client) => {
    let admin = (await query('SELECT id, active FROM administrators WHERE google_sub=$1 FOR UPDATE', [identity.sub], client)).rows[0];
    if (!admin && googleOwnsAddress(identity.email, identity.hostedDomain)) {
      admin = (await query('SELECT id, active FROM administrators WHERE google_email=$1 AND google_sub IS NULL AND google_link_until > now() FOR UPDATE', [identity.email], client)).rows[0];
      if (admin?.active) {
        await query('UPDATE administrators SET google_sub=$1, google_link_until=NULL WHERE id=$2', [identity.sub, admin.id], client);
        await audit(admin.id, 'auth.google_linked', 'administrator', {}, client);
      }
    }
    if (!admin?.active) return false;
    // authenticated_at no passado: a primeira operação sensível pede a senha.
    await query("INSERT INTO sessions(token_hash,administrator_id,expires_at,authenticated_at) VALUES($1,$2,now()+interval '8 hours','epoch')", [hash(raw), admin.id], client);
    await audit(admin.id, 'auth.login', 'session', { method: 'google' }, client);
    return true;
  });
  if (!entered) {
    await audit(null, 'auth.failed', 'login', { method: 'google' });
    throw refused();
  }
  return raw;
}

// Usado só pelo terminal. Trocar ou remover a conta encerra as sessões abertas.
export async function setAdminGoogle(adminId: string, googleEmail: string | null) {
  const email = googleEmail === null ? null : z.email().max(254).parse(googleEmail.trim().toLowerCase());
  await transaction(async (client) => {
    const updated = await query(`UPDATE administrators SET google_email=$1, google_sub=NULL,
      google_link_until=CASE WHEN $1::text IS NULL THEN NULL ELSE now()+interval '1 hour' END WHERE id=$2`, [email, adminId], client);
    if (!updated.rowCount) throw new HttpError(404, 'Conta administrativa não encontrada.');
    await query('UPDATE sessions SET revoked_at=now() WHERE administrator_id=$1 AND revoked_at IS NULL', [adminId], client);
    await audit(adminId, email ? 'auth.google_authorized' : 'auth.google_removed', 'administrator', {}, client);
  });
}
