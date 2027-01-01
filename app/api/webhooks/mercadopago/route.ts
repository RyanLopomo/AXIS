import { after } from 'next/server';
import { endpoint, respond, jsonBody, HttpError } from '../../../../src/server/security';
import { verifyMercadoSignature } from '../../../../src/server/providers';
import { reconcilePayment } from '../../../../src/server/orders';
import { flushOutbox } from '../../../../src/server/recovery';
export const runtime='nodejs';
export const maxDuration=60;
export async function POST(request:Request){return endpoint(async()=>{
  const url=new URL(request.url);const id=url.searchParams.get('data.id')||'';
  if(!/^\d{1,30}$/.test(id))throw new HttpError(400,'Identificador inválido.');
  verifyMercadoSignature(request,id);const body=await jsonBody(request,65536);
  if(body.type!=='payment')return respond({received:true,ignored:true});
  if(String(body.data?.id)!==id || !body.id)throw new HttpError(400,'Notificação divergente.');
  const result=await reconcilePayment('mercadopago',id,id+':'+String(body.id),String(body.action||'payment'));
  after(flushOutbox);return respond(result);
});}
