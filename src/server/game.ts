import { randomInt, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { databaseConfigured, query, transaction } from './db';
import { hash, HttpError, rateLimit, requestIdentity, token } from './security';

// ============================================================================
// MINIJOGO DA GARRA (servidor)
// Uma jogada grátis por aparelho; toda jogada ganha um desconto, sorteado aqui,
// nunca no navegador. As chances são os pesos dos prêmios ativos.
// Prêmios, chances e ativação vêm do banco (painel admin). Sem banco, só em
// desenvolvimento, roda uma demonstração sem gravar nada e sem prêmio resgatável.
// ============================================================================

export const playerCookie = 'axis_player';
export const claimCookie = 'axis_prize';
const playsPerAddressPerDay = 5;

export type PublicPrize = { id: string; label: string; percent: number; color: string };
type PrizeRow = { id: string; label: string; discount_percent: number; weight: number; valid_days: number; color: string };
export type PlayResult = { result: 'win'; prize: PublicPrize; validDays: number; demo: boolean; claimExpiresAt?: string };

// Só para ver o jogo localmente sem banco. Rótulos deixam claro que não são descontos reais.
const demoPrizes: (PublicPrize & { weight: number })[] = [
  { id: 'demo-5', label: 'Exemplo 5%', percent: 5, color: '#22d3ee', weight: 3 },
  { id: 'demo-10', label: 'Exemplo 10%', percent: 10, color: '#a78bfa', weight: 2 },
  { id: 'demo-15', label: 'Exemplo 15%', percent: 15, color: '#f59e0b', weight: 1 },
];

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

// Sorteio ponderado com gerador criptográfico. Sempre sai um prêmio quando há peso.
export function drawPrize<T extends { weight: number }>(prizes: T[], pick = randomInt): T | null {
  const total = prizes.reduce((sum, prize) => sum + prize.weight, 0);
  if (total <= 0) return null;
  let ticket = pick(total);
  for (const prize of prizes) {
    if (ticket < prize.weight) return prize;
    ticket -= prize.weight;
  }
  return null;
}

async function activePrizes(client?: Parameters<Parameters<typeof transaction>[0]>[0]) {
  // Na jogada (com transação), trava a configuração em modo compartilhado: o painel admin
  // não consegue desativar ou excluir um prêmio entre o sorteio e a gravação da jogada.
  const settings = (await query(`SELECT enabled FROM game_settings WHERE id${client ? ' FOR SHARE' : ''}`, [], client)).rows[0];
  const prizes = (await query<PrizeRow>(
    'SELECT id, label, discount_percent, weight, valid_days, color FROM game_prizes WHERE active AND weight > 0 ORDER BY discount_percent, label',
    [], client)).rows;
  return { enabled: Boolean(settings?.enabled) && prizes.length > 0, prizes };
}

const publicPrize = (row: PrizeRow): PublicPrize =>
  ({ id: row.id, label: row.label, percent: row.discount_percent, color: row.color });

// Login de cliente com Google (etapa seguinte): só aparece quando estiver configurado.
const googleLogin = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.SITE_URL && databaseConfigured());

export async function gameState(request: Request) {
  if (demoMode()) return { enabled: true, demo: true, played: false, pending: null, login: false, prizes: demoPrizes.map(({ weight: _weight, ...prize }) => prize) };
  if (!databaseConfigured()) return { enabled: false, demo: false, played: false, pending: null, login: false, prizes: [] };
  const { enabled, prizes } = await activePrizes();
  const player = playerToken(request);
  const played = player ? Boolean((await query('SELECT 1 FROM game_plays WHERE player_hash=$1', [hash('player:' + player)])).rowCount) : false;
  // Prêmio já sorteado e ainda não resgatado neste aparelho (ex.: o jogo foi fechado
  // no meio da animação). Lido do banco pelo token de resgate; o navegador não informa nada.
  const claim = played && player ? claimToken(request) : undefined;
  const pendingRow = claim ? (await query<{ prize_id: string; prize_snapshot: { label: string; percent: number; validDays: number; color: string }; claim_expires_at: Date }>(
    `SELECT prize_id, prize_snapshot, claim_expires_at FROM game_plays
     WHERE player_hash=$1 AND claim_hash=$2 AND claimed_by IS NULL AND claim_expires_at > now()`,
    [hash('player:' + player), hash('claim:' + claim)])).rows[0] : undefined;
  const pending: PlayResult | null = pendingRow ? {
    result: 'win',
    prize: { id: pendingRow.prize_id, label: pendingRow.prize_snapshot.label, percent: pendingRow.prize_snapshot.percent, color: pendingRow.prize_snapshot.color },
    validDays: pendingRow.prize_snapshot.validDays,
    demo: false,
    claimExpiresAt: new Date(pendingRow.claim_expires_at).toISOString(),
  } : null;
  // Aparelho sem cookie de jogador: o GET já entrega um. Assim, se a resposta da jogada
  // se perder (rede caiu no meio), a nova tentativa chega com o mesmo jogador e recebe 409
  // em vez de sortear um segundo prêmio.
  const newPlayer = !player && enabled ? token() : undefined;
  return { enabled, demo: false, played, pending, login: googleLogin(), prizes: enabled ? prizes.map(publicPrize) : [], newPlayer };
}

export async function play(request: Request): Promise<{ outcome: PlayResult; player?: string; claim?: { token: string; maxAge: number } }> {
  if (demoMode()) {
    const prize = drawPrize(demoPrizes)!;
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
    const { enabled, prizes } = await activePrizes(client);
    if (!enabled) throw new HttpError(503, 'Jogo indisponível no momento.');
    const prize = drawPrize(prizes.map((row) => ({ ...row, weight: Number(row.weight) })));
    if (!prize) throw new HttpError(503, 'Jogo indisponível no momento.');
    const id = randomUUID();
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
