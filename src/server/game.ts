import { randomInt, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { databaseConfigured, query, transaction } from './db';
import { hash, HttpError, rateLimit, requestIdentity, token } from './security';

// ============================================================================
// MINIJOGO DA GARRA (servidor)
// Uma jogada grátis por aparelho; o prêmio é sorteado aqui, nunca no navegador.
// Prêmios, chances e ativação vêm do banco (painel admin). Sem banco, só em
// desenvolvimento, roda uma demonstração sem gravar nada e sem prêmio resgatável.
// ============================================================================

export const playerCookie = 'axis_player';
export const claimCookie = 'axis_prize';
const playsPerAddressPerDay = 5;

export type PublicPrize = { id: string; label: string; percent: number; color: string };
type PrizeRow = { id: string; label: string; discount_percent: number; weight: number; valid_days: number; color: string };
export type PlayResult =
  | { result: 'win'; prize: PublicPrize; validDays: number; demo: boolean; claimExpiresAt?: string }
  | { result: 'miss'; demo: boolean };

// Só para ver o jogo localmente sem banco. Rótulos deixam claro que não são descontos reais.
const demoPrizes: (PublicPrize & { weight: number })[] = [
  { id: 'demo-5', label: 'Exemplo 5%', percent: 5, color: '#22d3ee', weight: 3 },
  { id: 'demo-10', label: 'Exemplo 10%', percent: 10, color: '#a78bfa', weight: 2 },
  { id: 'demo-15', label: 'Exemplo 15%', percent: 15, color: '#f59e0b', weight: 1 },
];
const demoMissWeight = 2;

export function demoMode() {
  return !databaseConfigured() && process.env.NODE_ENV !== 'production';
}

function cookieValue(request: Request, name: string) {
  const raw = request.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return undefined;
}

const tokenShape = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export function playerToken(request: Request) {
  const value = cookieValue(request, playerCookie);
  return value && tokenShape.safeParse(value).success ? value : undefined;
}

export function claimToken(request: Request) {
  const value = cookieValue(request, claimCookie);
  return value && tokenShape.safeParse(value).success ? value : undefined;
}

export function gameCookie(name: string, value: string, maxAge: number) {
  const secure = process.env.SITE_URL?.startsWith('https:') ? '; Secure' : '';
  return `${name}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

// Sorteio ponderado com gerador criptográfico.
export function drawPrize<T extends { weight: number }>(prizes: T[], missWeight: number, pick = randomInt): T | null {
  const total = prizes.reduce((sum, prize) => sum + prize.weight, missWeight);
  if (total <= 0) return null;
  let ticket = pick(total);
  for (const prize of prizes) {
    if (ticket < prize.weight) return prize;
    ticket -= prize.weight;
  }
  return null;
}

async function activePrizes(client?: Parameters<Parameters<typeof transaction>[0]>[0]) {
  const settings = (await query('SELECT enabled, miss_weight FROM game_settings WHERE id', [], client)).rows[0];
  const prizes = (await query<PrizeRow>(
    'SELECT id, label, discount_percent, weight, valid_days, color FROM game_prizes WHERE active AND weight > 0 ORDER BY discount_percent, label',
    [], client)).rows;
  return { enabled: Boolean(settings?.enabled) && prizes.length > 0, missWeight: Number(settings?.miss_weight ?? 0), prizes };
}

const publicPrize = (row: PrizeRow): PublicPrize =>
  ({ id: row.id, label: row.label, percent: row.discount_percent, color: row.color });

// Login de cliente com Google (etapa seguinte): só aparece quando estiver configurado.
const googleLogin = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.SITE_URL && databaseConfigured());

export async function gameState(request: Request) {
  if (demoMode()) return { enabled: true, demo: true, played: false, login: false, prizes: demoPrizes.map(({ weight: _weight, ...prize }) => prize) };
  if (!databaseConfigured()) return { enabled: false, demo: false, played: false, login: false, prizes: [] };
  const { enabled, prizes } = await activePrizes();
  const player = playerToken(request);
  const played = player ? Boolean((await query('SELECT 1 FROM game_plays WHERE player_hash=$1', [hash('player:' + player)])).rowCount) : false;
  return { enabled, demo: false, played, login: googleLogin(), prizes: enabled ? prizes.map(publicPrize) : [] };
}

export async function play(request: Request): Promise<{ outcome: PlayResult; player?: string; claim?: { token: string; maxAge: number } }> {
  if (demoMode()) {
    const prize = drawPrize(demoPrizes, demoMissWeight);
    if (!prize) return { outcome: { result: 'miss', demo: true } };
    const { weight: _weight, ...shown } = prize;
    return { outcome: { result: 'win', prize: shown, validDays: 7, demo: true } };
  }
  if (!databaseConfigured()) throw new HttpError(503, 'Jogo indisponível no momento.');
  const address = requestIdentity(request);
  if (address !== 'local') await rateLimit('game:' + address, playsPerAddressPerDay, 86400);
  const existing = playerToken(request);
  const player = existing || token();
  const playerHash = hash('player:' + player);
  return transaction(async (client) => {
    await query('SELECT pg_advisory_xact_lock(hashtext($1))', [playerHash], client);
    if ((await query('SELECT 1 FROM game_plays WHERE player_hash=$1', [playerHash], client)).rowCount) {
      throw new HttpError(409, 'Você já usou sua jogada grátis.');
    }
    const { enabled, missWeight, prizes } = await activePrizes(client);
    if (!enabled) throw new HttpError(503, 'Jogo indisponível no momento.');
    const prize = drawPrize(prizes.map((row) => ({ ...row, weight: Number(row.weight) })), missWeight);
    const id = randomUUID();
    if (!prize) {
      await query('INSERT INTO game_plays(id, player_hash) VALUES($1,$2)', [id, playerHash], client);
      return { outcome: { result: 'miss', demo: false }, player: existing ? undefined : player };
    }
    const claim = token();
    const claimSeconds = 3600; // tempo para entrar com Google e guardar o prêmio na conta
    const snapshot = { label: prize.label, percent: prize.discount_percent, validDays: prize.valid_days, color: prize.color };
    const expires = (await query(
      `INSERT INTO game_plays(id, player_hash, prize_id, prize_snapshot, claim_hash, claim_expires_at)
       VALUES($1,$2,$3,$4,$5, now() + $6 * interval '1 second') RETURNING claim_expires_at`,
      [id, playerHash, prize.id, JSON.stringify(snapshot), hash('claim:' + claim), claimSeconds], client)).rows[0].claim_expires_at as Date;
    return {
      outcome: { result: 'win', prize: publicPrize(prize), validDays: prize.valid_days, demo: false, claimExpiresAt: expires.toISOString() },
      player: existing ? undefined : player,
      claim: { token: claim, maxAge: claimSeconds },
    };
  });
}
