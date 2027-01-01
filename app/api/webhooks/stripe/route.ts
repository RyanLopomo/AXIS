import { after } from 'next/server';
import { endpoint, respond, HttpError, bodyBytes } from '../../../../src/server/security';
import { stripeClient } from '../../../../src/server/providers';
import { reconcilePayment } from '../../../../src/server/orders';
import { flushOutbox } from '../../../../src/server/recovery';
import type Stripe from 'stripe';
export const runtime='nodejs';
export const maxDuration=60;
export async function POST(request:Request){return endpoint(async()=>{
  if(Number(request.headers.get('content-length')||0)>262144)throw new HttpError(413,'Evento muito grande.');
  const raw=await bodyBytes(request,262144);
  const stripe=stripeClient();let event:Stripe.Event;
  try {event=stripe.webhooks.constructEvent(raw,request.headers.get('stripe-signature')||'',process.env.STRIPE_WEBHOOK_SECRET!,300);}catch{throw new HttpError(400,'Assinatura inválida.');}
  if(event.account && event.account!==process.env.STRIPE_ACCOUNT_ID)throw new HttpError(400,'Conta divergente.');
  if(event.type.startsWith('checkout.session.')) {
    const session=event.data.object as Stripe.Checkout.Session;
    const result=await reconcilePayment('stripe',session.id,event.id,event.type);
    after(flushOutbox);return respond(result);
  }
  if(event.type.startsWith('charge.')) {
    const object=event.data.object as unknown as {payment_intent?:string;charge?:string};
    let intent=object.payment_intent;
    if(!intent && object.charge){const charge=await stripe.charges.retrieve(object.charge);intent=typeof charge.payment_intent==='string'?charge.payment_intent:charge.payment_intent?.id;}
    if(intent) {const sessions=await stripe.checkout.sessions.list({payment_intent:intent,limit:1});if(sessions.data[0])return respond(await reconcilePayment('stripe',sessions.data[0].id,event.id,event.type));}
  }
  return respond({received:true,ignored:true});
});}
