import { endpoint, respond, jsonBody, originCheck } from '../../../src/server/security';
import { startCheckout } from '../../../src/server/orders';
export const runtime='nodejs';
export async function POST(request:Request){return endpoint(async()=>{
  originCheck(request);const result=await startCheckout(request,await jsonBody(request,4096));const response=respond({orderId:result.orderId,url:result.url});
  response.headers.set('Set-Cookie',`axis_order_${result.orderId}=${result.accessToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${process.env.SITE_URL?.startsWith('https:')?'; Secure':''}`);
  return response;
});}
