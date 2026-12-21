import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { query, transaction } from './db';
import { audit, hash, HttpError, sign, equal, rateLimit, requestIdentity } from './security';
import { providerSettings } from './catalog';
import { createCheckout, inspectPayment, liveMode, paymentConfiguration, refundPayment, type Provider, type VerifiedPayment } from './providers';
import { canTransition, type OrderState } from './payment-state';
import { signedObject, storageConfigured } from './storage';
import type { PoolClient } from 'pg';
import { currentCustomer } from './customers';
import { confirmReservation, discountedAmount, lockBestDiscount, releaseDiscount, reserveDiscount, type DiscountSnapshot } from './discounts';

const checkoutSchema=z.object({productId:z.uuid(),provider:z.enum(['stripe','mercadopago']),email:z.email().max(254).transform(v=>v.toLowerCase().trim()),idempotencyKey:z.uuid()}).strict();
export function orderToken(id:string){return sign('order:'+id);}
export function deliveryConfigured(){return storageConfigured()&&Boolean(process.env.RESEND_API_KEY&&process.env.EMAIL_FROM);}
export async function startCheckout(request:Request,input:unknown,checkout=createCheckout,deliveryReady=deliveryConfigured) {
  const data=checkoutSchema.parse(input);
  await rateLimit('checkout:'+requestIdentity(request),20,3600);
  if(process.env.COMMERCE_LEGAL_APPROVED!=='true')throw new HttpError(503,'Compras aguardam configuração comercial.');
  if(!deliveryReady())throw new HttpError(503,'Entrega e recuperação da compra ainda não configuradas.');
  const settings=await providerSettings();
  if(!settings[data.provider].enabled || !paymentConfiguration(data.provider).ready)throw new HttpError(503,'Este provedor não está disponível.');
  const requestHash=hash(JSON.stringify([data.productId,data.email]));
  // Desconto do minijogo: só para o cliente conectado comprando com o e-mail da própria conta.
  const account=await currentCustomer(request);
  const created=await transaction(async client=>{
    await query('SELECT pg_advisory_xact_lock(hashtext($1))',[data.idempotencyKey],client);
    let order=(await query('SELECT * FROM orders WHERE idempotency_key=$1 FOR UPDATE',[data.idempotencyKey],client)).rows[0];
    if(order && order.request_hash!==requestHash)throw new HttpError(409,'Chave de compra já utilizada com outros dados.');
    const product=(await query('SELECT * FROM products WHERE id=$1 AND archived_at IS NULL AND published_data IS NOT NULL FOR SHARE',[data.productId],client)).rows[0];
    const productData=product?.published_data;
    if(!productData || productData.mode!=='paid' || !productData.available || !productData.providers.includes(data.provider)) throw new HttpError(409,'Produto indisponível para compra.');
    if(!(await query('SELECT 1 FROM product_versions WHERE product_id=$1 AND available=true LIMIT 1',[product.id],client)).rowCount) throw new HttpError(409,'Entrega do produto ainda não disponível.');
    if(!order) {
      const customer=(await query('INSERT INTO customers(id,email) VALUES($1,$2) ON CONFLICT(email) DO UPDATE SET email=EXCLUDED.email RETURNING id',[randomUUID(),data.email],client)).rows[0];
      const id=randomUUID();const base=productData.salePrice??productData.price;
      if(!Number.isSafeInteger(base)||base<=0)throw new HttpError(400,'Preço inválido.');
      const best=account&&account.id===customer.id?await lockBestDiscount(client,account.id):null;
      const applied=best?discountedAmount(base,best.percent):null;
      const gameDiscount:DiscountSnapshot|null=best&&applied?{id:best.id,label:best.label,percent:best.percent,baseAmount:base,discountAmount:applied.off}:null;
      const amount=applied?applied.amount:base;
      order=(await query('INSERT INTO orders(id,customer_id,idempotency_key,request_hash,access_hash,amount,currency) VALUES($1,$2,$3,$4,$5,$6,\'BRL\') RETURNING *',[id,customer.id,data.idempotencyKey,requestHash,hash(orderToken(id)),amount],client)).rows[0];
      await query('INSERT INTO order_items(order_id,product_id,name,amount,snapshot) VALUES($1,$2,$3,$4,$5)',[id,product.id,productData.name,amount,JSON.stringify(gameDiscount?{...productData,gameDiscount}:productData)],client);
      if(gameDiscount)await reserveDiscount(client,gameDiscount.id,id);
      await query("INSERT INTO order_history(id,order_id,status,reason) VALUES($1,$2,'pending','checkout.created')",[randomUUID(),id],client);
    } else {
      // Pedido retomado: o desconto gravado nele precisa continuar reservado para ele.
      const snapshot=(await query('SELECT snapshot FROM order_items WHERE order_id=$1 LIMIT 1',[order.id],client)).rows[0]?.snapshot;
      if(snapshot?.gameDiscount && !['approved','refunded','partially_refunded','disputed','chargeback'].includes(order.status))await confirmReservation(client,order.id,snapshot.gameDiscount);
    }
    if(['approved','refunded','partially_refunded','disputed','chargeback'].includes(order.status))throw new HttpError(409,'Pedido já possui pagamento confirmado.');
    const existing=(await query('SELECT * FROM payments WHERE order_id=$1 AND provider=$2',[order.id,data.provider],client)).rows[0];
    if(existing?.checkout_url)return {order,payment:existing,reused:true,name:productData.name};
    if(existing)throw new HttpError(409,'Tentativa em processamento. Consulte o pedido antes de tentar novamente.');
    const payment=(await query('INSERT INTO payments(id,order_id,provider,amount) VALUES($1,$2,$3,$4) RETURNING *',[randomUUID(),order.id,data.provider,order.amount],client)).rows[0];
    return {order,payment,reused:false,name:productData.name};
  });
  if(!created.reused) {
    try {
      const remote=await checkout(data.provider,{id:created.order.id,paymentId:created.payment.id,amount:created.order.amount,email:data.email,name:created.name},settings);
      await query(`UPDATE payments SET remote_id=COALESCE(remote_id,$1),checkout_id=$2,checkout_url=$3,
        status=CASE WHEN status IN ('creating','uncertain') THEN 'pending' ELSE status END,updated_at=now() WHERE id=$4`,[remote.remoteId,remote.checkoutId,remote.url,created.payment.id]);
      created.payment.checkout_url=remote.url;
    } catch {
      // An ambiguous timeout must never trigger an automatic second financial request.
      await query("UPDATE payments SET status='uncertain',last_error='checkout.requires_reconciliation',updated_at=now() WHERE id=$1 AND status IN ('creating','uncertain')",[created.payment.id]);
      throw new HttpError(503,'Não foi possível confirmar o checkout. Consulte o pedido antes de repetir.');
    }
  }
  return {orderId:created.order.id,url:created.payment.checkout_url,accessToken:orderToken(created.order.id)};
}
export async function reconcilePayment(provider:Provider,remoteId:string,eventId:string,eventType:string,inspect=inspectPayment,deadline?:number) {
  return transaction(async client=>{
    // Serialize provider reads as well as writes; a stale in-flight read cannot restore disputed access.
    await query('SELECT pg_advisory_xact_lock(hashtext($1))',[provider+':'+remoteId],client);
    if((await query('SELECT 1 FROM payment_events WHERE provider=$1 AND event_id=$2',[provider,eventId],client)).rowCount)return {duplicate:true};
    return applyVerifiedPayment(await inspect(provider,remoteId),eventId,eventType,client);
  },deadline);
}
export async function applyVerifiedPayment(verified:VerifiedPayment,eventId:string,eventType:string,existingClient?:PoolClient) {
  const expected=verified.provider==='stripe'?process.env.STRIPE_ACCOUNT_ID:process.env.MERCADOPAGO_COLLECTOR_ID;
  if(verified.account!==expected || verified.live!==liveMode() || verified.currency!=='BRL' || !Number.isSafeInteger(verified.amount) || !Number.isSafeInteger(verified.refunded) || verified.refunded<0 || verified.refunded>verified.amount) throw new HttpError(400,'Pagamento divergente.');
  const apply=async(client:PoolClient)=>{
    const order=(await query('SELECT * FROM orders WHERE id=$1 FOR UPDATE',[verified.orderId],client)).rows[0];
    if(!order)throw new HttpError(400,'Pedido inválido.');
    const payment=(await query('SELECT * FROM payments WHERE id=$1 AND order_id=$2 AND provider=$3 FOR UPDATE',[verified.paymentId,order.id,verified.provider],client)).rows[0];
    if(!payment || payment.amount!==verified.amount || order.amount!==verified.amount || (verified.provider==='stripe' && payment.remote_id && payment.remote_id!==verified.remoteId))throw new HttpError(400,'Pagamento divergente.');
    const inserted=await query('INSERT INTO payment_events(provider,event_id,payment_id,type,result) VALUES($1,$2,$3,$4,\'verified\') ON CONFLICT DO NOTHING RETURNING event_id',[verified.provider,eventId,payment.id,eventType],client);
    if(!inserted.rowCount)return {duplicate:true};
    const paid=['approved','partially_refunded','refunded','disputed','chargeback'].includes(verified.status);
    const remote=(await query('SELECT * FROM remote_transactions WHERE provider=$1 AND remote_id=$2 FOR UPDATE',[verified.provider,verified.remoteId],client)).rows[0];
    if(remote && remote.payment_id!==payment.id)throw new HttpError(400,'Transação já vinculada.');
    await query(`INSERT INTO remote_transactions(provider,remote_id,payment_id,status,amount,refunded_amount,paid_at) VALUES($1,$2,$3,$4,$5,$6,CASE WHEN $7 THEN now() END)
      ON CONFLICT(provider,remote_id) DO UPDATE SET status=EXCLUDED.status,refunded_amount=GREATEST(remote_transactions.refunded_amount,EXCLUDED.refunded_amount),paid_at=COALESCE(remote_transactions.paid_at,EXCLUDED.paid_at),updated_at=now()`,
      [verified.provider,verified.remoteId,payment.id,verified.status,verified.amount,verified.refunded,paid],client);
    const additional=order.settled_payment_id && (order.settled_payment_id!==payment.id || order.settled_remote_id!==verified.remoteId);
    if(additional) {
      if(paid) {await query('UPDATE remote_transactions SET additional_charge=true WHERE provider=$1 AND remote_id=$2',[verified.provider,verified.remoteId],client);
        await query("UPDATE payment_events SET result='additional_payment_requires_review' WHERE provider=$1 AND event_id=$2",[verified.provider,eventId],client);
        await audit(null,'payment.additional_charge',order.id,{paymentId:payment.id,remoteId:verified.remoteId},client);}
      return {additionalPayment:paid,ignored:!paid};
    }
    const paymentStatus=canTransition((payment.status==='uncertain'||payment.status==='creating'?'pending':payment.status) as OrderState,verified.status)?verified.status:payment.status;
    await query('UPDATE payments SET remote_id=CASE WHEN $4 THEN $1 ELSE remote_id END,status=$2,refunded_amount=GREATEST(refunded_amount,$3),paid_at=CASE WHEN $4 THEN COALESCE(paid_at,now()) ELSE paid_at END,updated_at=now(),last_error=NULL WHERE id=$5',[verified.remoteId,paymentStatus,verified.refunded,paid,payment.id],client);
    if(verified.confirmedRefunds?.length)await query("UPDATE refunds SET reconciled=true,status='succeeded',updated_at=now() WHERE payment_id=$1 AND remote_id=ANY($2::text[])",[payment.id,verified.confirmedRefunds],client);
    if(!canTransition(order.status,verified.status))return {stale:true};
    if(verified.refunded<order.refunded_amount)return {stale:true};
    await query('UPDATE orders SET status=$1,refunded_amount=$2,settled_payment_id=CASE WHEN $3 THEN COALESCE(settled_payment_id,$4) ELSE settled_payment_id END,settled_remote_id=CASE WHEN $3 THEN COALESCE(settled_remote_id,$6) ELSE settled_remote_id END,updated_at=now() WHERE id=$5',[verified.status,verified.refunded,paid,payment.id,order.id,verified.remoteId],client);
    if(order.status!==verified.status)await query('INSERT INTO order_history(id,order_id,previous_status,status,reason) VALUES($1,$2,$3,$4,$5)',[randomUUID(),order.id,order.status,verified.status,'provider.verified'],client);
    if(['approved','partially_refunded'].includes(verified.status)) {
      const items=(await query('SELECT product_id FROM order_items WHERE order_id=$1',[order.id],client)).rows;
      for(const item of items)await query('INSERT INTO entitlements(id,order_id,product_id) VALUES($1,$2,$3) ON CONFLICT(order_id,product_id) DO UPDATE SET revoked_at=NULL',[randomUUID(),order.id,item.product_id],client);
      if(!['approved','partially_refunded'].includes(order.status)) {
        const customer=(await query('SELECT email FROM customers WHERE id=$1',[order.customer_id],client)).rows[0];
        await query('INSERT INTO email_outbox(id,recipient,payload) VALUES($1,$2,$3)',[randomUUID(),customer.email,JSON.stringify({kind:'purchase',orderId:order.id})],client);
      }
      // Pago: o desconto gravado no pedido precisa ficar com ele. Se já foi para outro pedido,
      // o pagamento vale, mas fica registrado para revisão (possível uso duplo do desconto).
      const discountId=(await query("SELECT snapshot->'gameDiscount'->>'id' AS id FROM order_items WHERE order_id=$1 AND snapshot ? 'gameDiscount' LIMIT 1",[order.id],client)).rows[0]?.id;
      if(discountId) {
        const bound=await query('UPDATE customer_discounts SET used_order_id=$1,used_at=COALESCE(used_at,now()) WHERE id=$2::uuid AND (used_order_id IS NULL OR used_order_id=$1) RETURNING id',[order.id,discountId],client);
        if(!bound.rowCount) {
          await query("UPDATE payment_events SET result='discount_conflict_requires_review' WHERE provider=$1 AND event_id=$2",[verified.provider,eventId],client);
          await audit(null,'discount.conflict',order.id,{discountId,paymentId:payment.id},client);
        }
      }
    } else if(['refunded','disputed','chargeback'].includes(verified.status))await query('UPDATE entitlements SET revoked_at=now() WHERE order_id=$1',[order.id],client);
    // Pedido cancelado ou expirado: o desconto volta para a conta. Uma recusa isolada não
    // libera, porque o mesmo pedido pode ter outro pagamento em aberto.
    if(['cancelled','expired'].includes(verified.status))await releaseDiscount(client,order.id);
    return {status:verified.status};
  };
  return existingClient?apply(existingClient):transaction(apply);
}
export async function verifyOrderAccess(request:Request,id:string) {
  z.uuid().parse(id); const bearer=request.headers.get('authorization')?.replace(/^Bearer /,'');
  const cookie=request.headers.get('cookie')?.split(';').map(v=>v.trim()).find(v=>v.startsWith(`axis_order_${id}=`))?.split('=')[1];
  const raw=bearer||cookie||'';
  if(!raw || !equal(raw,orderToken(id)))throw new HttpError(404,'Compra não encontrada ou acesso expirado.');
  const order=(await query('SELECT * FROM orders WHERE id=$1 AND access_hash=$2',[id,hash(raw)])).rows[0];
  if(!order)throw new HttpError(404,'Compra não encontrada ou acesso expirado.');return order;
}
export async function orderDetails(request:Request,id:string) {
  const order=await verifyOrderAccess(request,id);
  const [items,history,downloads]=await Promise.all([
    query('SELECT name,amount FROM order_items WHERE order_id=$1',[id]),
    query('SELECT status,created_at FROM order_history WHERE order_id=$1 ORDER BY created_at',[id]),
    query(`SELECT v.id,v.version,v.sha256,p.data->>'name' AS name FROM entitlements e JOIN products p ON p.id=e.product_id
      JOIN product_versions v ON v.product_id=e.product_id WHERE e.order_id=$1 AND e.revoked_at IS NULL AND v.available=true ORDER BY v.created_at DESC`,[id])
  ]);
  return {id,status:order.status,amount:order.amount,currency:order.currency,refundedAmount:order.refunded_amount,items:items.rows,history:history.rows,
    downloads:['approved','partially_refunded'].includes(order.status)?downloads.rows:[]};
}
export async function authorizeDownload(request:Request,orderId:string,versionId:string) {
  const order=await verifyOrderAccess(request,orderId);z.uuid().parse(versionId);
  await rateLimit('download:'+orderId,20,3600);
  if(!['approved','partially_refunded'].includes(order.status))throw new HttpError(403,'Acesso ao download indisponível.');
  return transaction(async client=>{
    // Recheck under the same order lock used by refunds and webhook delivery.
    const current=(await query('SELECT status FROM orders WHERE id=$1 FOR UPDATE',[orderId],client)).rows[0];
    if(!['approved','partially_refunded'].includes(current.status))throw new HttpError(403,'Acesso revogado.');
    const row=(await query(`SELECT v.*,e.id AS entitlement_id FROM product_versions v JOIN entitlements e ON e.product_id=v.product_id
      WHERE v.id=$1 AND v.available=true AND e.order_id=$2 AND e.revoked_at IS NULL`,[versionId,orderId],client)).rows[0];
    if(!row)throw new HttpError(404,'Arquivo indisponível.');
    const url=await signedObject(row.object_key,60,true);
    await query('INSERT INTO download_logs(id,entitlement_id,version_id) VALUES($1,$2,$3)',[randomUUID(),row.entitlement_id,versionId],client);
    return {url,sha256:row.sha256,expiresIn:60};
  });
}
export async function requestRefund(adminId:string,paymentId:string,amount:number,key:string,refund=refundPayment,reconcile=reconcilePayment) {
  const pending=await transaction(async client=>{
    const payment=(await query('SELECT * FROM payments WHERE id=$1 FOR UPDATE',[paymentId],client)).rows[0];
    if(!payment || !payment.remote_id || !['approved','partially_refunded'].includes(payment.status))throw new HttpError(409,'Pagamento não reembolsável.');
    const existing=(await query('SELECT * FROM refunds WHERE idempotency_key=$1',[key],client)).rows[0];
    if(existing) {if(existing.payment_id!==paymentId || existing.amount!==amount)throw new HttpError(409,'Chave já utilizada.');return {payment,refund:existing,reused:true};}
    const reserved=(await query("SELECT COALESCE(sum(amount),0)::integer AS amount FROM refunds WHERE payment_id=$1 AND reconciled=false AND status IN ('pending','uncertain','succeeded','approved')",[paymentId],client)).rows[0].amount;
    if(amount<=0 || !Number.isSafeInteger(amount) || amount>payment.amount-payment.refunded_amount-reserved)throw new HttpError(409,'Valor excede saldo reembolsável.');
    const refund=(await query('INSERT INTO refunds(id,payment_id,idempotency_key,amount,administrator_id) VALUES($1,$2,$3,$4,$5) RETURNING *',[randomUUID(),paymentId,key,amount,adminId],client)).rows[0];
    await audit(adminId,'refund.requested',paymentId,{amount,refundId:refund.id},client);return {payment,refund,reused:false};
  });
  if(pending.reused||pending.refund.status!=='pending')return {id:pending.refund.id,status:pending.refund.status};
  try {
    const result=await refund(pending.payment.provider,pending.payment.remote_id,amount,key);
    await query('UPDATE refunds SET remote_id=$1,status=$2,updated_at=now() WHERE id=$3',[result.id,result.status,pending.refund.id]);
    await reconcile(pending.payment.provider,pending.payment.remote_id,'refund:'+pending.refund.id,'refund.reconciled');
    await audit(adminId,'refund.submitted',paymentId,{refundId:pending.refund.id});return result;
  } catch {await query("UPDATE refunds SET status='uncertain',updated_at=now() WHERE id=$1",[pending.refund.id]);throw new HttpError(503,'Reembolso em verificação. Não crie uma nova solicitação.');}
}
