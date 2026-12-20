import { endpoint, HttpError, rateLimit, requestIdentity } from '../../../../src/server/security';
import { query } from '../../../../src/server/db';
import { signedObject } from '../../../../src/server/storage';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{slug:string}>}){return endpoint(async()=>{
  const slug=(await params).slug;await rateLimit('free:'+requestIdentity(request),30,3600);
  const row=(await query(`SELECT v.object_key FROM products p JOIN product_versions v ON v.product_id=p.id WHERE p.slug=$1 AND p.archived_at IS NULL
    AND p.published_data->>'mode'='free' AND p.published_data->>'available'='true' AND v.available=true ORDER BY v.created_at DESC LIMIT 1`,[slug])).rows[0];
  if(!row)throw new HttpError(404,'Download indisponível.');
  return new Response(null,{status:302,headers:{Location:await signedObject(row.object_key),'Cache-Control':'private, no-store'}});
});}
