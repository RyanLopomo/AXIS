import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { query, transaction } from './db';
import { audit, HttpError } from './security';

// ============================================================================
// MINIJOGO NO PAINEL ADMIN
// - Ligar/desligar o jogo, cadastrar prêmios (rótulo, % de desconto, peso,
//   validade, cor) e acompanhar jogadas, resgates e descontos usados.
// - Toda alteração passa por uma trava no banco, confere a versão lida pelo
//   painel (edição concorrente responde 409) e fica no registro de auditoria.
// - O jogo nunca fica ligado sem pelo menos um prêmio ativo com peso > 0.
// - Prêmio já sorteado não pode ser excluído (o histórico aponta para ele):
//   desative-o. Jogadas antigas guardam uma cópia do prêmio e não mudam.
// ============================================================================

type Client = Parameters<Parameters<typeof transaction>[0]>[0];
const configLock = 83573917; // trava única das alterações do minijogo

// Versão = updated_at em microssegundos, em texto (Date do JS perde os microssegundos).
const version = "(extract(epoch from updated_at)*1000000)::bigint::text";
const versionShape = z.string().regex(/^\d{1,20}$/);

export const prizeInput = z.object({
  id: z.uuid().optional(),
  version: versionShape.optional(),
  label: z.string().trim().min(1, 'Informe o nome do prêmio.').max(60, 'Use até 60 caracteres no nome.'),
  percent: z.number().int().min(1, 'O desconto vai de 1% a 90%.').max(90, 'O desconto vai de 1% a 90%.'),
  weight: z.number().int().min(0, 'O peso não pode ser negativo.').max(1_000_000, 'Use um peso de até 1.000.000.'),
  validDays: z.number().int().min(1, 'A validade vai de 1 a 365 dias.').max(365, 'A validade vai de 1 a 365 dias.'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Escolha uma cor válida.'),
  active: z.boolean(),
}).strict();

export const settingsInput = z.object({ enabled: z.boolean(), version: versionShape }).strict();
export const deleteInput = z.object({ id: z.uuid(), version: versionShape }).strict();

const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.SITE_URL);

export async function gameAdminState() {
  const [settings, prizes, totals, recent] = await Promise.all([
    query(`SELECT enabled, updated_at, ${version} AS version FROM game_settings WHERE id`),
    query(`SELECT p.id, p.label, p.discount_percent AS percent, p.weight, p.valid_days AS "validDays", p.color, p.active,
        p.updated_at AS "updatedAt", ${version.replace('updated_at', 'p.updated_at')} AS version,
        (SELECT count(*)::int FROM game_plays g WHERE g.prize_id=p.id) AS plays
      FROM game_prizes p ORDER BY p.active DESC, p.discount_percent, p.label`),
    query(`SELECT
        (SELECT count(*)::int FROM game_plays) AS plays,
        (SELECT count(*)::int FROM game_plays WHERE created_at > now() - interval '7 days') AS "playsWeek",
        (SELECT count(*)::int FROM game_plays WHERE claimed_by IS NOT NULL) AS claimed,
        (SELECT count(*)::int FROM game_plays WHERE claimed_by IS NULL AND claim_expires_at <= now()) AS "claimExpired",
        (SELECT count(*)::int FROM customer_discounts d JOIN orders o ON o.id=d.used_order_id
           WHERE o.settled_payment_id IS NOT NULL AND o.status NOT IN ('refunded','chargeback')) AS "usedInPurchases",
        (SELECT COALESCE(sum((i.snapshot->'gameDiscount'->>'discountAmount')::bigint),0)::bigint::text
           FROM order_items i JOIN orders o ON o.id=i.order_id
           WHERE o.settled_payment_id IS NOT NULL AND o.status NOT IN ('refunded','chargeback')
             AND i.snapshot ? 'gameDiscount') AS "discountGiven"`),
    query(`SELECT to_char(created_at AT TIME ZONE 'America/Sao_Paulo','YYYY-MM-DD') AS day, count(*)::int AS plays
      FROM game_plays WHERE created_at > now() - interval '14 days' GROUP BY day ORDER BY day DESC`),
  ]);
  const row = settings.rows[0];
  return {
    enabled: Boolean(row?.enabled),
    version: row?.version as string,
    googleLogin: googleConfigured(),
    prizes: prizes.rows,
    stats: totals.rows[0],
    recent: recent.rows,
  };
}

// Prêmios que o sorteio pode tirar, considerando a mudança que está sendo feita.
async function drawableCount(client: Client, ignoreId?: string) {
  return (await query<{ n: number }>(
    'SELECT count(*)::int AS n FROM game_prizes WHERE active AND weight > 0 AND ($1::uuid IS NULL OR id <> $1::uuid)',
    [ignoreId ?? null], client)).rows[0].n;
}
async function gameEnabled(client: Client) {
  return Boolean((await query('SELECT enabled FROM game_settings WHERE id FOR UPDATE', [], client)).rows[0]?.enabled);
}
const lastPrizeError = () => new HttpError(409, 'O jogo está ligado e este é o único prêmio que pode ser sorteado. Desligue o jogo ou ative outro prêmio antes.');
const staleError = () => new HttpError(409, 'Este item foi alterado em outra aba ou por outra pessoa. Atualize o painel e confira antes de salvar.');

export async function saveGameSettings(adminId: string, input: unknown) {
  const data = settingsInput.parse(input);
  return transaction(async (client) => {
    await query('SELECT pg_advisory_xact_lock($1)', [configLock], client);
    const current = (await query(`SELECT enabled, ${version} AS version FROM game_settings WHERE id FOR UPDATE`, [], client)).rows[0];
    if (!current || current.version !== data.version) throw staleError();
    if (data.enabled && (await drawableCount(client)) === 0) throw new HttpError(409, 'Cadastre pelo menos um prêmio ativo com peso maior que zero antes de ligar o jogo.');
    // clock_timestamp(): hora real da gravação (now() é o início da transação e pode
    // ficar mais antigo que uma gravação concluída enquanto esta esperava a trava).
    await query('UPDATE game_settings SET enabled=$1, updated_at=clock_timestamp() WHERE id', [data.enabled], client);
    await audit(adminId, data.enabled ? 'game.enabled' : 'game.disabled', 'game_settings', {}, client);
    return { enabled: data.enabled };
  });
}

export async function savePrize(adminId: string, input: unknown) {
  const data = prizeInput.parse(input);
  return transaction(async (client) => {
    await query('SELECT pg_advisory_xact_lock($1)', [configLock], client);
    const enabled = await gameEnabled(client);
    const drawable = data.active && data.weight > 0;
    if (!data.id) {
      const id = randomUUID();
      await query(`INSERT INTO game_prizes(id,label,discount_percent,weight,valid_days,color,active) VALUES($1,$2,$3,$4,$5,$6,$7)`,
        [id, data.label, data.percent, data.weight, data.validDays, data.color.toLowerCase(), data.active], client);
      await audit(adminId, 'game.prize_created', id, { percent: data.percent, weight: data.weight, active: data.active }, client);
      return { id };
    }
    if (!data.version) throw new HttpError(400, 'Atualize o painel e tente novamente.');
    const current = (await query(`SELECT ${version} AS version FROM game_prizes WHERE id=$1 FOR UPDATE`, [data.id], client)).rows[0];
    if (!current) throw new HttpError(404, 'Prêmio não encontrado. Atualize o painel.');
    if (current.version !== data.version) throw staleError();
    if (enabled && !drawable && (await drawableCount(client, data.id)) === 0) throw lastPrizeError();
    await query(`UPDATE game_prizes SET label=$2, discount_percent=$3, weight=$4, valid_days=$5, color=$6, active=$7, updated_at=clock_timestamp() WHERE id=$1`,
      [data.id, data.label, data.percent, data.weight, data.validDays, data.color.toLowerCase(), data.active], client);
    await audit(adminId, 'game.prize_updated', data.id, { percent: data.percent, weight: data.weight, active: data.active }, client);
    return { id: data.id };
  });
}

export async function deletePrize(adminId: string, input: unknown) {
  const data = deleteInput.parse(input);
  return transaction(async (client) => {
    await query('SELECT pg_advisory_xact_lock($1)', [configLock], client);
    const enabled = await gameEnabled(client);
    const current = (await query(`SELECT ${version} AS version FROM game_prizes WHERE id=$1 FOR UPDATE`, [data.id], client)).rows[0];
    if (!current) throw new HttpError(404, 'Prêmio não encontrado. Atualize o painel.');
    if (current.version !== data.version) throw staleError();
    if ((await query('SELECT 1 FROM game_plays WHERE prize_id=$1 LIMIT 1', [data.id], client)).rowCount) {
      throw new HttpError(409, 'Este prêmio já foi sorteado e fica no histórico. Desative-o em vez de excluir.');
    }
    if (enabled && (await drawableCount(client, data.id)) === 0) throw lastPrizeError();
    try {
      await query('DELETE FROM game_prizes WHERE id=$1', [data.id], client);
    } catch (error) {
      // Defesa extra: uma jogada gravou este prêmio no mesmo instante.
      if ((error as { code?: string }).code === '23503') throw new HttpError(409, 'Este prêmio acabou de ser sorteado e fica no histórico. Desative-o em vez de excluir.');
      throw error;
    }
    await audit(adminId, 'game.prize_deleted', data.id, {}, client);
    return { ok: true };
  });
}
