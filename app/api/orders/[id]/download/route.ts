import { z } from 'zod';
import { endpoint, respond, jsonBody, originCheck } from '../../../../../src/server/security';
import { authorizeDownload } from '../../../../../src/server/orders';
export const runtime='nodejs';
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){return endpoint(async()=>{
  originCheck(request);const {versionId}=z.object({versionId:z.uuid()}).strict().parse(await jsonBody(request,4096));
  return respond(await authorizeDownload(request,(await params).id,versionId));
});}
