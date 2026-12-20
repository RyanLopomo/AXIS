import { endpoint, respond } from '../../../../src/server/security';
import { orderDetails } from '../../../../src/server/orders';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){return endpoint(async()=>respond(await orderDetails(request,(await params).id)));}
