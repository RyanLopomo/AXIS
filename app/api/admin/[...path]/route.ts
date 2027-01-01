import { after } from 'next/server';
import { z } from 'zod';
import { authorize, login, sessionCookie, reauthenticate } from '../../../../src/server/auth';
import { query, transaction } from '../../../../src/server/db';
import { endpoint, respond, jsonBody, audit, HttpError, originCheck, bodyBytes } from '../../../../src/server/security';
import { saveProduct, productAction, saveSettings } from '../../../../src/server/catalog';
import { paymentConfiguration, testProvider, pendingMercadoPayments, findStripeCheckout, type Provider } from '../../../../src/server/providers';
import { reconcilePayment, requestRefund } from '../../../../src/server/orders';
import { flushOutbox } from '../../../../src/server/recovery';
import { uploadMedia, storageConfigured, deleteMediaObject, verifyInstaller } from '../../../../src/server/storage';
import { randomUUID } from 'node:crypto';
import { startAdminGoogle } from '../../../../src/server/admin-google';
import { googleConfigured } from '../../../../src/server/google';
import { gameAdminState, saveGameSettings, savePrize, deletePrize } from '../../../../src/server/game-admin';

export const runtime='nodejs';
type Context={params:Promise<{path:string[]}>};
export async function GET(request:Request,context:Context) {return endpoint(async()=>{
  const path=(await context.params).path.join('/');
  // Única leitura pública: a tela de login precisa saber se mostra o botão do Google.
  if(path==='login-options')return respond({google:googleConfigured()});
  const session=await authorize(request);
  const url=new URL(request.url);
  if(path==='session')return respond({email:session.email,csrf:session.csrf});
  if(path==='products')return respond((await query('SELECT * FROM products ORDER BY position,id')).rows);
  if(path==='settings')return respond((await query('SELECT * FROM site_settings ORDER BY key')).rows);
  if(path==='media')return respond({configured:storageConfigured(),items:(await query('SELECT id,name,mime,size,sha256,alt,created_at FROM media WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 200')).rows});
  if(path==='game')return respond(await gameAdminState());
  if(path==='audit')return respond((await query('SELECT action,resource,detail,created_at FROM audit_logs ORDER BY created_at DESC LIMIT 100')).rows);
  if(path==='revisions') {
    const resource=z.enum(['product','settings']).parse(url.searchParams.get('resource'));const id=z.string().max(100).parse(url.searchParams.get('id'));
    return respond((await query('SELECT id,data,created_at FROM revisions WHERE resource=$1 AND resource_id=$2 ORDER BY created_at DESC LIMIT 30',[resource,id])).rows);
  }
  if(path==='payments')return respond({stripe:paymentConfiguration('stripe'),mercadopago:paymentConfiguration('mercadopago'),
    additionalCharges:(await query('SELECT provider,remote_id,payment_id,status,amount,refunded_amount FROM remote_transactions WHERE additional_charge=true ORDER BY updated_at DESC LIMIT 100')).rows,
    events:(await query('SELECT provider,event_id,type,result,created_at FROM payment_events ORDER BY created_at DESC LIMIT 100')).rows,
    errors:(await query('SELECT id,order_id,provider,status,last_error,updated_at FROM payments WHERE last_error IS NOT NULL ORDER BY updated_at DESC LIMIT 100')).rows});
  if(path==='orders') {
    const search=z.string().max(200).parse(url.searchParams.get('q')||'');const status=z.string().max(40).parse(url.searchParams.get('status')||'');
    const offset=z.coerce.number().int().min(0).max(100000).parse(url.searchParams.get('offset')||0);
    return respond((await query(`SELECT o.*,c.email FROM orders o JOIN customers c ON c.id=o.customer_id
      WHERE ($1='' OR o.id::text ILIKE $2 OR c.email ILIKE $2) AND ($3='' OR o.status=$3) ORDER BY o.created_at DESC LIMIT 50 OFFSET $4`,[search,'%'+search+'%',status,offset])).rows);
  }
  if(path.startsWith('orders/')) {
    const id=z.uuid().parse(path.split('/')[1]); const order=(await query('SELECT o.*,c.email FROM orders o JOIN customers c ON c.id=o.customer_id WHERE o.id=$1',[id])).rows[0];
    if(!order)throw new HttpError(404,'Pedido não encontrado.');
    return respond({order,items:(await query('SELECT * FROM order_items WHERE order_id=$1',[id])).rows,
      history:(await query('SELECT * FROM order_history WHERE order_id=$1 ORDER BY created_at',[id])).rows,
      payments:(await query('SELECT id,provider,status,amount,refunded_amount,paid_at,last_error FROM payments WHERE order_id=$1',[id])).rows});
  }
  if(path==='versions'){const product=z.union([z.uuid(),z.literal('')]).parse(url.searchParams.get('product')||'');return respond((await query('SELECT * FROM product_versions WHERE ($1=\'\' OR product_id::text=$1) ORDER BY created_at DESC LIMIT 200',[product])).rows);}
  if(path==='dashboard') {
    const from=z.iso.date().parse(url.searchParams.get('from')||'2000-01-01');const to=z.iso.date().parse(url.searchParams.get('to')||'2100-01-01');
    const product=z.union([z.uuid(),z.literal('')]).parse(url.searchParams.get('product')||'');
    const where="o.created_at >= ($1::date::timestamp AT TIME ZONE 'America/Sao_Paulo') AND o.created_at < (($2::date+1)::timestamp AT TIME ZONE 'America/Sao_Paulo') AND ($3='' OR EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id AND i.product_id::text=$3))";
    const values=[from,to,product];
    const [counts,sales,best,audits,licenses,ledger]=await Promise.all([
      query(`SELECT count(*)::int AS orders,count(*) FILTER(WHERE status='approved')::int AS approved,count(*) FILTER(WHERE status IN ('pending','processing'))::int AS pending,
        count(*) FILTER(WHERE status IN ('cancelled','expired','declined'))::int AS cancelled,COALESCE(sum(amount) FILTER(WHERE settled_payment_id IS NOT NULL),0)::bigint::text AS gross,
        COALESCE(sum(refunded_amount),0)::bigint::text AS refunds FROM orders o WHERE ${where}`,values),
      query(`SELECT to_char(o.created_at AT TIME ZONE 'America/Sao_Paulo','YYYY-MM-DD') AS day,count(*)::int AS orders,COALESCE(sum(amount) FILTER(WHERE settled_payment_id IS NOT NULL),0)::bigint::text AS amount FROM orders o WHERE ${where} GROUP BY day ORDER BY day DESC LIMIT 90`,values),
      query(`SELECT i.name,count(*)::int AS sales FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.settled_payment_id IS NOT NULL AND ${where} GROUP BY i.product_id,i.name ORDER BY sales DESC LIMIT 10`,values),
      query('SELECT action,resource,created_at FROM audit_logs ORDER BY created_at DESC LIMIT 10'),query("SELECT count(*)::int AS count FROM licenses WHERE status='active'"),
      query(`SELECT COALESCE(sum(r.amount) FILTER(WHERE r.paid_at IS NOT NULL),0)::bigint::text AS gross,COALESCE(sum(r.refunded_amount),0)::bigint::text AS refunds FROM remote_transactions r JOIN payments p ON p.id=r.payment_id JOIN orders o ON o.id=p.order_id WHERE ${where}`,values)]);
    return respond({...counts.rows[0],...ledger.rows[0],net:null,sales:sales.rows,best:best.rows,activities:audits.rows,licenses:licenses.rows[0].count,
      integrations:{stripe:paymentConfiguration('stripe'),mercadopago:paymentConfiguration('mercadopago'),storage:storageConfigured(),licensing:'integration_pending'}});
  }
  throw new HttpError(404,'Operação não encontrada.');
});}
export async function POST(request:Request,context:Context) {return endpoint(async()=>{
  const path=(await context.params).path.join('/');
  if(path==='login') {const raw=await login(request,await jsonBody(request,4096));const response=respond({ok:true});response.headers.set('Set-Cookie',sessionCookie(raw));return response;}
  if(path==='google-start') {const {url,cookie}=await startAdminGoogle(request);const response=respond({url});response.headers.set('Set-Cookie',cookie);return response;}
  if(path==='reauth') {await reauthenticate(request,await jsonBody(request,4096));return respond({ok:true});}
  const session=await authorize(request,true,['refund','versions','version-action','revoke-sessions','game-settings'].includes(path));
  if(path==='logout') {await query('UPDATE sessions SET revoked_at=now() WHERE token_hash=$1',[session.hash]);await audit(session.id,'auth.logout','session');const response=respond({ok:true});response.headers.set('Set-Cookie',sessionCookie('',0));return response;}
  if(path==='revoke-sessions') {await query('UPDATE sessions SET revoked_at=now() WHERE administrator_id=$1',[session.id]);await audit(session.id,'auth.sessions_revoked','sessions');return respond({ok:true});}
  if(path==='media') {
    if(Number(request.headers.get('content-length')||0)>4*1024*1024+65536)throw new HttpError(413,'Envie arquivos de até 4 MB.');
    const bytes=await bodyBytes(request,4*1024*1024+65536);
    const form=await new Response(bytes,{headers:{'Content-Type':request.headers.get('content-type')||''}}).formData();const file=form.get('file');const alt=z.string().max(300).parse(form.get('alt')||'');
    if(!(file instanceof File))throw new HttpError(400,'Selecione um arquivo.');
    const result=await uploadMedia(file,alt);await audit(session.id,'media.uploaded',result.id);return respond(result,201);
  }
  const input=await jsonBody(request);
  if(path==='products') {
    const data=z.object({id:z.uuid().optional(),revision:z.number().int().optional(),publish:z.boolean(),data:z.unknown()}).strict().parse(input);
    return respond(await saveProduct(session.id,data.data,data.id,data.revision,data.publish));
  }
  if(path==='product-action') {
    const data=z.object({id:z.uuid(),revision:z.number().int(),action:z.enum(['archive','unpublish','delete','duplicate','restore'])}).strict().parse(input);
    await productAction(session.id,data.id,data.action,data.revision);return respond({ok:true});
  }
  if(path==='product-order') {
    const ids=z.array(z.uuid()).max(1000).refine(a=>new Set(a).size===a.length).parse(input.ids);
    await transaction(async client=>{await query("SELECT pg_advisory_xact_lock(83573915)",[],client);
      for(const [index,id] of ids.entries())await query('UPDATE products SET position=$1 WHERE id=$2',[index,id],client);
      await audit(session.id,'product.reordered','products',{},client);});return respond({ok:true});
  }
  if(path==='settings') {
    const data=z.object({key:z.enum(['content','contacts','payments']),revision:z.number().int(),publish:z.boolean(),data:z.unknown()}).strict().parse(input);
    await saveSettings(session.id,data.key,data.data,data.revision,data.publish);return respond({ok:true});
  }
  if(path==='media-update') {const data=z.object({id:z.uuid(),alt:z.string().max(300)}).strict().parse(input);await query('UPDATE media SET alt=$1 WHERE id=$2 AND deleted_at IS NULL',[data.alt,data.id]);await audit(session.id,'media.updated',data.id);return respond({ok:true});}
  if(path==='media-delete') {
    const id=z.uuid().parse(input.id);
    await transaction(async client=>{
    await query('SELECT pg_advisory_xact_lock(83573916)',[],client);
    const used=await query('SELECT 1 FROM products WHERE data::text LIKE $1 OR published_data::text LIKE $1 UNION ALL SELECT 1 FROM site_settings WHERE draft::text LIKE $1 OR published::text LIKE $1',['%'+id+'%'],client);
    if(used.rowCount)throw new HttpError(409,'Mídia em uso. Substitua as referências antes de excluir.');
    const media=(await query('SELECT object_key FROM media WHERE id=$1 AND deleted_at IS NULL',[id],client)).rows[0];if(!media)throw new HttpError(404,'Mídia não encontrada.');
    await deleteMediaObject(media.object_key);await query('UPDATE media SET deleted_at=now() WHERE id=$1',[id],client);await audit(session.id,'media.deleted',id,{},client);
    });return respond({ok:true});
  }
  // Minijogo: ligar/desligar exige senha confirmada nos últimos 5 minutos.
  if(path==='game-settings')return respond(await saveGameSettings(session.id,input));
  if(path==='game-prize')return respond(await savePrize(session.id,input));
  if(path==='game-prize-delete')return respond(await deletePrize(session.id,input));
  if(path==='test-provider')return respond(await testProvider(z.enum(['stripe','mercadopago']).parse(input.provider)));
  if(path==='reconcile') {
    const id=z.uuid().parse(input.id);const payments=(await query('SELECT * FROM payments WHERE order_id=$1',[id])).rows;
    for(const payment of payments) {
      if(payment.provider==='stripe'&&!payment.remote_id){const order=(await query('SELECT created_at FROM orders WHERE id=$1',[id])).rows[0];const found=await findStripeCheckout(id,payment.id,order.created_at);
        if(found){payment.remote_id=found.id;await query('UPDATE payments SET remote_id=$1,checkout_id=$1,checkout_url=$2 WHERE id=$3',[found.id,found.url,payment.id]);}}
      const ids=payment.provider==='mercadopago'?await pendingMercadoPayments(id):payment.remote_id?[payment.remote_id]:[];
      for(const remote of ids)await reconcilePayment(payment.provider as Provider,remote,'reconcile:'+randomUUID(),'manual.reconciliation');
    }
    await audit(session.id,'order.reconciled',id);after(flushOutbox);return respond({ok:true});
  }
  if(path==='refund') {
    const data=z.object({paymentId:z.uuid(),amount:z.number().int().positive(),idempotencyKey:z.uuid(),confirmation:z.literal('REEMBOLSAR')}).strict().parse(input);
    return respond(await requestRefund(session.id,data.paymentId,data.amount,data.idempotencyKey));
  }
  if(path==='versions') {
    const data=z.object({productId:z.uuid(),version:z.string().min(1).max(80),objectKey:z.string().max(500),sha256:z.string().regex(/^[a-f0-9]{64}$/),available:z.boolean()}).strict().parse(input);
    await verifyInstaller(data.objectKey,data.sha256);
    await query('INSERT INTO product_versions(id,product_id,version,object_key,sha256,available) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),data.productId,data.version,data.objectKey,data.sha256,data.available]);
    await audit(session.id,'version.registered',data.productId);return respond({ok:true});
  }
  if(path==='version-action') {
    const data=z.object({id:z.uuid(),available:z.boolean()}).strict().parse(input);
    await query('UPDATE product_versions SET available=$1 WHERE id=$2',[data.available,data.id]);await audit(session.id,'version.availability',data.id,{available:data.available});return respond({ok:true});
  }
  originCheck(request);throw new HttpError(404,'Operação não encontrada.');
});}
