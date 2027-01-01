import { after } from 'next/server';
import { z } from 'zod';
import { endpoint, respond, jsonBody, originCheck } from '../../../src/server/security';
import { recoverAccess, consumeRecovery, flushOutbox } from '../../../src/server/recovery';
export const runtime='nodejs';
export const maxDuration=60;
export async function POST(request:Request){return endpoint(async()=>{
  originCheck(request);const input=await jsonBody(request,4096);
  if(input.token){const {token}=z.object({token:z.string().max(100)}).strict().parse(input);const orders=await consumeRecovery(token);const response=respond({orders:orders.map(row=>({id:row.id}))});
    for(const row of orders)response.headers.append('Set-Cookie',`axis_order_${row.id}=${row.token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${process.env.SITE_URL?.startsWith('https:')?'; Secure':''}`);return response;}
  await recoverAccess(request,input);after(flushOutbox);return respond({message:'Se houver compras para esse e-mail, enviaremos um link de recuperação.'});
});}
