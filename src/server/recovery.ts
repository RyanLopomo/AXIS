import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { query, transaction } from './db';
import { encrypt, decrypt, hash, token, HttpError, rateLimit, requestIdentity, equal } from './security';
import { orderToken, reconcilePayment } from './orders';
import { pendingMercadoPayments, findStripeCheckout, type Provider } from './providers';

export function emailConfigured(){return Boolean(process.env.RESEND_API_KEY&&process.env.EMAIL_FROM);}
export async function recoverAccess(request:Request,input:unknown){
  const {email}=z.object({email:z.email().max(254).transform(v=>v.trim().toLowerCase())}).strict().parse(input);
  await rateLimit('recovery:ip:'+requestIdentity(request),10,3600);await rateLimit('recovery:email:'+email,3,3600);
  if(!emailConfigured())throw new HttpError(503,'Recuperação por e-mail ainda não configurada. Use o suporte oficial.');
  await transaction(async client=>{
    const customer=(await query('SELECT id FROM customers WHERE email=$1',[email],client)).rows[0];
    if(!customer)return;
    const raw=token();
    await query("INSERT INTO access_recovery(token_hash,customer_id,expires_at) VALUES($1,$2,now()+interval '20 minutes')",[hash(raw),customer.id],client);
    await query('INSERT INTO email_outbox(id,recipient,payload) VALUES($1,$2,$3)',[randomUUID(),email,JSON.stringify({kind:'recovery',encryptedToken:encrypt(raw)})],client);
  });
}
export async function consumeRecovery(raw:string){
  if(!/^[A-Za-z0-9_-]{43}$/.test(raw))throw new HttpError(400,'Link inválido ou expirado.');
  return transaction(async client=>{
    const recovery=(await query('UPDATE access_recovery SET used_at=now() WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() RETURNING customer_id',[hash(raw)],client)).rows[0];
    if(!recovery)throw new HttpError(400,'Link inválido ou expirado.');
    return (await query('SELECT id FROM orders WHERE customer_id=$1 ORDER BY created_at DESC LIMIT 20',[recovery.customer_id],client)).rows.map(row=>({id:row.id,token:orderToken(row.id)}));
  });
}
export async function sendOutbox(limit=5,deadline=Date.now()+45000){
  if(!emailConfigured())return {sent:0,blocked:true};let sent=0;
  for(let i=0;i<limit&&Date.now()<deadline-12000;i++)await transaction(async client=>{
    const row=(await query('SELECT * FROM email_outbox WHERE sent_at IS NULL AND attempts<5 AND next_attempt_at<=now() ORDER BY next_attempt_at LIMIT 1 FOR UPDATE SKIP LOCKED',[],client)).rows[0];
    if(!row)return;
    const payload=row.payload;let text='';
    if(payload.kind==='recovery')text=`Recupere suas compras AXIS em ${process.env.SITE_URL}/recuperar#token=${decrypt(payload.encryptedToken)}\nO link é de uso único e expira em 20 minutos. Ignore se não solicitou.`;
    else text=`O pagamento da sua compra AXIS foi confirmado. Consulte ${process.env.SITE_URL}/compra/${payload.orderId}. Se este navegador não possui acesso, recupere pelo e-mail da compra em ${process.env.SITE_URL}/recuperar.`;
    try{
      const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'axis-email-'+row.id},
        body:JSON.stringify({from:process.env.EMAIL_FROM,to:[row.recipient],subject:payload.kind==='recovery'?'Recuperar compra AXIS':'Sua compra AXIS',text}),signal:AbortSignal.timeout(Math.max(1,Math.min(10000,deadline-Date.now()-1000)))});
      if(!response.ok)throw new Error('Delivery failed');
      await query("UPDATE email_outbox SET sent_at=now(),attempts=attempts+1,payload='{}'::jsonb WHERE id=$1",[row.id],client);sent++;
    }catch{await query("UPDATE email_outbox SET attempts=attempts+1,next_attempt_at=now()+power(2,attempts)*interval '1 minute' WHERE id=$1",[row.id],client);}
  },deadline);return {sent,blocked:false};
}
// Executado após a resposta das rotas que enfileiram e-mails. Falhas mantêm o item na fila
// e nunca afetam a confirmação de pagamento já gravada.
export async function flushOutbox(){
  try{await sendOutbox(3,Date.now()+30000);}catch{console.error('axis.email.flush_failed');}
}
export function verifyCron(request:Request){
  const secret=process.env.CRON_SECRET;if(!secret || !equal(request.headers.get('authorization')||'','Bearer '+secret))throw new HttpError(401,'Não autorizado.');
}
export async function maintenance(deadline=Date.now()+45000){
  const pending=(await query("SELECT p.*,o.created_at AS order_created_at FROM payments p JOIN orders o ON o.id=p.order_id WHERE (p.status IN ('creating','uncertain','pending','processing') OR p.last_error IS NOT NULL) AND p.updated_at<now()-interval '1 minute' ORDER BY p.updated_at LIMIT 5")).rows;
  let reconciled=0;let failed=0;let inspections=0;
  for(const payment of pending)try{
    if(Date.now()>deadline-28000||inspections>=3)break;
    if(payment.provider==='stripe'&&!payment.remote_id){const found=await findStripeCheckout(payment.order_id,payment.id,payment.order_created_at);
      if(found){payment.remote_id=found.id;await query("UPDATE payments SET remote_id=$1,checkout_id=$1,checkout_url=$2,last_error=NULL WHERE id=$3",[found.id,found.url,payment.id]);}}
    const ids=payment.provider==='mercadopago'?await pendingMercadoPayments(payment.order_id):payment.remote_id?[payment.remote_id]:[];
    let processed=0;
    for(const id of ids){if(Date.now()>deadline-28000||inspections>=3)break;inspections++;await reconcilePayment(payment.provider as Provider,id,'scheduled:'+randomUUID(),'scheduled.reconciliation',undefined,deadline);processed++;}
    await query('UPDATE payments SET updated_at=now() WHERE id=$1',[payment.id]);if(processed)reconciled++;
  }catch{failed++;await query("UPDATE payments SET updated_at=now(),last_error='reconciliation.failed' WHERE id=$1",[payment.id]);}
  for(const sql of ['DELETE FROM rate_limits WHERE reset_at<now()',"DELETE FROM sessions WHERE expires_at<now()-interval '1 day'",'DELETE FROM access_recovery WHERE expires_at<now()']){
    if(Date.now()>deadline-13000)break;await query(sql);
  }
  return {reconciled,failed,inspections,email:await sendOutbox(2,deadline)};
}
