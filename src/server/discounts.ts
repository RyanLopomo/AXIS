import type { PoolClient } from 'pg';
import { query } from './db';
import { HttpError } from './security';

// ============================================================================
// DESCONTO DO MINIJOGO NA COMPRA
// - Só vale para o cliente conectado e para o e-mail da própria conta.
// - Fica reservado no pedido ao criar o checkout (uma vez só) e volta para a
//   conta se o pedido for recusado, cancelado ou expirar.
// - Valores em centavos inteiros; o preço final nunca fica abaixo de 1 centavo.
// ============================================================================

export type DiscountSnapshot = { id: string; label: string; percent: number; baseAmount: number; discountAmount: number };

export function discountedAmount(base: number, percent: number) {
  if (!Number.isSafeInteger(base) || base <= 0 || !Number.isInteger(percent) || percent < 1 || percent > 90) throw new HttpError(400, 'Desconto inválido.');
  const off = Math.round((base * percent) / 100);
  return { amount: Math.max(1, base - off), off: Math.min(off, base - 1) };
}

// Escolhe o maior desconto válido da conta e trava a linha até o fim da transação.
export async function lockBestDiscount(client: PoolClient, customerId: string) {
  return (await query<{ id: string; label: string; percent: number }>(
    `SELECT id, label, percent FROM customer_discounts
     WHERE customer_id=$1 AND used_order_id IS NULL AND expires_at > now()
     ORDER BY percent DESC, expires_at LIMIT 1 FOR UPDATE`, [customerId], client)).rows[0] ?? null;
}

export async function reserveDiscount(client: PoolClient, discountId: string, orderId: string) {
  const updated = await query(
    'UPDATE customer_discounts SET used_order_id=$2, used_at=now() WHERE id=$1 AND used_order_id IS NULL AND expires_at > now()',
    [discountId, orderId], client);
  if (updated.rowCount !== 1) throw new HttpError(409, 'Desconto não está mais disponível. Atualize a página.');
}

// Pedido retomado com a mesma chave: o desconto do pedido precisa continuar reservado para ele.
export async function confirmReservation(client: PoolClient, orderId: string, snapshot: DiscountSnapshot) {
  const reserved = await query('SELECT 1 FROM customer_discounts WHERE id=$1 AND used_order_id=$2', [snapshot.id, orderId], client);
  if (reserved.rowCount) return;
  await reserveDiscount(client, snapshot.id, orderId);
}

export async function releaseDiscount(client: PoolClient, orderId: string) {
  await query('UPDATE customer_discounts SET used_order_id=NULL, used_at=NULL WHERE used_order_id=$1', [orderId], client);
}
