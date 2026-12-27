import { createHash } from 'node:crypto';
import { z } from 'zod';
import { databaseConfigured } from './db';
import { equal, HttpError } from './security';

// ============================================================================
// GOOGLE (OpenID Connect, fluxo de código com PKCE)
// Partes comuns ao login de cliente (customers.ts) e ao do painel
// (admin-google.ts). Cada um tem cookie, endereço de retorno e sessão próprios.
// Variáveis: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SITE_URL, AXIS_SECRET.
// ============================================================================

const authorizeUrl = 'https://accounts.google.com/o/oauth2/v2/auth';
const tokenUrl = 'https://oauth2.googleapis.com/token';
const issuers = ['https://accounts.google.com', 'accounts.google.com'];

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.SITE_URL && databaseConfigured());
}

export function authorizationUrl(data: { state: string; nonce: string; verifier: string }, redirectUri: string) {
  const url = new URL(authorizeUrl);
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri, response_type: 'code', scope: 'openid email',
    state: data.state, nonce: data.nonce, code_challenge: createHash('sha256').update(data.verifier).digest('base64url'),
    code_challenge_method: 'S256', prompt: 'select_account',
  }).toString();
  return url.toString();
}

const idClaims = z.object({
  iss: z.string(), aud: z.string(), sub: z.string().min(1).max(255), email: z.email().max(254),
  email_verified: z.boolean(), exp: z.number(), nonce: z.string(), hd: z.string().optional(),
}).loose();

// O id_token chega direto do Google pelo canal do servidor (TLS), por isso as
// declarações são conferidas sem baixar chaves (OpenID Connect Core, 3.1.3.7).
export function readIdToken(idToken: string, nonce: string, now = Date.now()) {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new HttpError(400, 'Resposta do Google inválida.');
  const claims = idClaims.parse(JSON.parse(Buffer.from(parts[1], 'base64url').toString()));
  if (!issuers.includes(claims.iss) || claims.aud !== process.env.GOOGLE_CLIENT_ID) throw new HttpError(400, 'Resposta do Google inválida.');
  if (claims.exp * 1000 < now) throw new HttpError(400, 'Login expirado. Tente novamente.');
  if (!equal(claims.nonce, nonce)) throw new HttpError(400, 'Resposta do Google inválida.');
  if (!claims.email_verified) throw new HttpError(403, 'Use uma conta Google com e-mail verificado.');
  return { sub: claims.sub, email: claims.email.trim().toLowerCase(), hostedDomain: claims.hd?.toLowerCase() };
}

export type Exchange = (body: URLSearchParams) => Promise<{ id_token?: string }>;
export const exchangeWithGoogle: Exchange = async (body) => {
  const response = await fetch(tokenUrl, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new HttpError(502, 'Não foi possível confirmar o login com o Google.');
  return response.json();
};

export async function exchangeCode(code: string, verifier: string, redirectUri: string, exchange: Exchange) {
  const result = await exchange(new URLSearchParams({
    code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    redirect_uri: redirectUri, grant_type: 'authorization_code', code_verifier: verifier,
  }));
  if (!result.id_token) throw new HttpError(502, 'Não foi possível confirmar o login com o Google.');
  return result.id_token;
}
