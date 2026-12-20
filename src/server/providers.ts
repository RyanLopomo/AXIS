import Stripe from 'stripe';
import { MercadoPagoConfig, Preference, Payment, PaymentRefund, User, WebhookSignatureValidator } from 'mercadopago';
import { HttpError } from './security';
import { cents, type OrderState } from './payment-state';
import type { providerSettingsSchema } from './contracts';
import type { z } from 'zod';

export type Provider='stripe'|'mercadopago';
export type VerifiedPayment={provider:Provider,paymentId:string,remoteId:string,orderId:string,amount:number,currency:string,status:OrderState,refunded:number,live:boolean,account:string,confirmedRefunds?:string[]};
type Checkout={id:string,paymentId:string,amount:number,email:string,name:string};
export function liveMode() { return process.env.PAYMENT_ENV==='live'; }
export function paymentConfiguration(provider:Provider) {
  const required=provider==='stripe'?['STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET','STRIPE_ACCOUNT_ID']:['MERCADOPAGO_ACCESS_TOKEN','MERCADOPAGO_WEBHOOK_SECRET','MERCADOPAGO_COLLECTOR_ID'];
  const configured=required.every(key=>Boolean(process.env[key]));
  const approved=!liveMode() || process.env.LIVE_PAYMENTS_APPROVED==='true';
  const stripeKeyValid=provider!=='stripe' || (process.env.STRIPE_SECRET_KEY||'').startsWith(liveMode()?'sk_live_':'sk_test_');
  return {configured,ready:configured&&approved&&stripeKeyValid,environment:liveMode()?'production':'sandbox'};
}
function ensure(provider:Provider) {if(!paymentConfiguration(provider).ready) throw new HttpError(503,'Provedor não configurado para este ambiente.');}
export function validateMercadoEnvironment(tags:string[]=[]){
  const testCredential=process.env.MERCADOPAGO_ACCESS_TOKEN?.startsWith('TEST-')||tags.includes('test_user');
  if(liveMode()?testCredential:!testCredential)throw new HttpError(503,'A conta e a credencial não correspondem ao ambiente de pagamento.');
}
export function stripeClient(timeout=10000) { ensure('stripe'); return new Stripe(process.env.STRIPE_SECRET_KEY!,{timeout,maxNetworkRetries:0}); }
function mpClient(timeout=10000) {ensure('mercadopago');return new MercadoPagoConfig({accessToken:process.env.MERCADOPAGO_ACCESS_TOKEN!,options:{timeout}});}
export async function testProvider(provider:Provider) {
  if(provider==='stripe') {const account=await stripeClient().accounts.retrieve(null);if(account.id!==process.env.STRIPE_ACCOUNT_ID)throw new HttpError(503,'Conta comercial divergente.');}
  else {const account=await new User(mpClient()).get();if(String(account.id)!==process.env.MERCADOPAGO_COLLECTOR_ID)throw new HttpError(503,'Conta comercial divergente.');validateMercadoEnvironment(account.tags);}
  return {connected:true,environment:paymentConfiguration(provider).environment};
}
export async function createCheckout(provider:Provider,order:Checkout,settings:z.infer<typeof providerSettingsSchema>) {
  await testProvider(provider);const origin=process.env.SITE_URL!;
  if(provider==='stripe') {
    const session=await stripeClient().checkout.sessions.create({mode:'payment',client_reference_id:order.id,
      customer_email:order.email,metadata:{order_id:order.id,payment_id:order.paymentId},
      payment_intent_data:{metadata:{order_id:order.id,payment_id:order.paymentId}},
      line_items:[{price_data:{currency:'brl',unit_amount:order.amount,product_data:{name:order.name}},quantity:1}],
      ...(settings.stripe.methods.length?{payment_method_types:settings.stripe.methods}:{}),
      success_url:`${origin}/compra/${order.id}`,cancel_url:`${origin}/compra/${order.id}`,
    },{idempotencyKey:order.paymentId});
    if(!session.url)throw new Error('Missing checkout URL');return {checkoutId:session.id,url:session.url,remoteId:session.id};
  }
  const preference=await new Preference(mpClient()).create({body:{
    external_reference:order.id,metadata:{payment_id:order.paymentId,order_id:order.id},
    items:[{id:order.id,title:order.name,quantity:1,currency_id:'BRL',unit_price:order.amount/100}],payer:{email:order.email},
    back_urls:{success:`${origin}/compra/${order.id}`,pending:`${origin}/compra/${order.id}`,failure:`${origin}/compra/${order.id}`},
    notification_url:`${origin}/api/webhooks/mercadopago`,payment_methods:{installments:settings.mercadopago.installments,
      excluded_payment_types:settings.mercadopago.excludedTypes.map(id=>({id}))}},requestOptions:{idempotencyKey:order.paymentId}});
  const url=liveMode()?preference.init_point:preference.sandbox_init_point;
  if(!preference.id||!url) throw new Error('Missing checkout URL');return {checkoutId:preference.id,url,remoteId:null};
}
export async function inspectPayment(provider:Provider,remoteId:string):Promise<VerifiedPayment> {
  if(provider==='stripe') {
    const stripe=stripeClient(5000);const [session,account]=await Promise.all([
      stripe.checkout.sessions.retrieve(remoteId,{expand:['payment_intent.latest_charge']}),stripe.accounts.retrieve(null)
    ]);
    const intent=session.payment_intent && typeof session.payment_intent!=='string'?session.payment_intent:null;
    const charge=intent?.latest_charge && typeof intent.latest_charge!=='string'?intent.latest_charge:null;
    const refunded=charge?.amount_refunded||0;
    const refunds=refunded&&charge?(await stripe.refunds.list({charge:charge.id,limit:100})).data:[];
    let status:OrderState=session.payment_status==='paid'?'approved':session.status==='expired'?'expired':intent?.status==='processing'?'processing':intent?.status==='canceled'?'cancelled':'pending';
    if(charge?.disputed) {
      const disputes=await stripe.disputes.list({charge:charge.id,limit:1}); const dispute=disputes.data[0];
      status=dispute?.status==='lost'?'chargeback':dispute?.status==='won'?'approved':'disputed';
    }
    if(refunded && status!=='chargeback' && status!=='disputed') status=refunded===(session.amount_total||0)?'refunded':'partially_refunded';
    return {provider,paymentId:session.metadata?.payment_id||'',remoteId:session.id,orderId:session.client_reference_id||'',
      amount:session.amount_total||0,currency:(session.currency||'').toUpperCase(),status,refunded,live:session.livemode,account:account.id,confirmedRefunds:refunds.filter(refund=>refund.status==='succeeded').map(refund=>refund.id)};
  }
  const payment=await new Payment(mpClient(5000)).get({id:remoteId});
  const statuses:Record<string,OrderState>={approved:'approved',pending:'pending',in_process:'processing',authorized:'processing',rejected:'declined',cancelled:'cancelled',refunded:'refunded',charged_back:'chargeback',in_mediation:'disputed'};
  const refunded=cents(payment.transaction_amount_refunded||0);let status=statuses[payment.status||'']||'pending';
  const refunds=refunded?await new PaymentRefund(mpClient(5000)).list({payment_id:remoteId}):[];
  if(status==='approved'&&refunded)status=refunded===cents(payment.transaction_amount||0)?'refunded':'partially_refunded';
  return {provider,paymentId:String(payment.metadata?.payment_id||''),remoteId:String(payment.id),orderId:payment.external_reference||'',
    amount:cents(payment.transaction_amount||0),currency:payment.currency_id||'',status,refunded,live:Boolean(payment.live_mode),account:String(payment.collector_id),confirmedRefunds:refunds.filter(refund=>refund.status==='approved').map(refund=>String(refund.id))};
}
export function verifyMercadoSignature(request:Request,dataId:string) {
  ensure('mercadopago');
  if(!request.headers.get('x-request-id')||!dataId)throw new HttpError(400,'Notificação inválida.');
  try {WebhookSignatureValidator.validate({xSignature:request.headers.get('x-signature'),xRequestId:request.headers.get('x-request-id'),
    dataId,secret:process.env.MERCADOPAGO_WEBHOOK_SECRET!,toleranceSeconds:300});}
  catch {throw new HttpError(400,'Assinatura inválida.');}
}
export async function refundPayment(provider:Provider,remoteId:string,amount:number,key:string) {
  await testProvider(provider);
  if(provider==='stripe') {
    const session=await stripeClient().checkout.sessions.retrieve(remoteId);
    const intent=typeof session.payment_intent==='string'?session.payment_intent:session.payment_intent?.id;
    if(!intent)throw new HttpError(409,'Pagamento sem transação confirmada.');
    const refund=await stripeClient().refunds.create({payment_intent:intent,amount},{idempotencyKey:key});
    return {id:refund.id,status:refund.status||'pending'};
  }
  const refund=await new PaymentRefund(mpClient()).create({payment_id:remoteId,body:{amount:amount/100},requestOptions:{idempotencyKey:key}});
  return {id:String(refund.id),status:refund.status||'pending'};
}
export async function pendingMercadoPayments(orderId:string) {
  const found=await new Payment(mpClient(5000)).search({options:{external_reference:orderId,limit:20}});
  return (found.results||[]).map(p=>String(p.id));
}
export async function findStripeCheckout(orderId:string,paymentId:string,createdAt:Date|string){
  const sessions=await stripeClient(5000).checkout.sessions.list({limit:100,created:{gte:Math.floor(new Date(createdAt).getTime()/1000)-60}});
  return sessions.data.find(session=>session.client_reference_id===orderId&&session.metadata?.payment_id===paymentId)||null;
}

