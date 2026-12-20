import { endpoint, respond } from '../../../src/server/security';
import { maintenance, verifyCron } from '../../../src/server/recovery';
export const runtime='nodejs';
export const maxDuration=60;
export async function GET(request:Request){return endpoint(async()=>{verifyCron(request);return respond(await maintenance());});}
