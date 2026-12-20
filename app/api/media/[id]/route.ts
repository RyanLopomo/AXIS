import { z } from 'zod';
import { query } from '../../../../src/server/db';
import { signedObject } from '../../../../src/server/storage';
import { endpoint, HttpError } from '../../../../src/server/security';
import { authorize } from '../../../../src/server/auth';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){return endpoint(async()=>{
  const id=z.uuid().parse((await params).id);
  const published=await query('SELECT 1 FROM products WHERE archived_at IS NULL AND published_data::text LIKE $1 UNION ALL SELECT 1 FROM site_settings WHERE key IN (\'content\') AND published::text LIKE $1',['%'+id+'%']);
  if(!published.rowCount)await authorize(request);
  const media=(await query('SELECT object_key FROM media WHERE id=$1 AND deleted_at IS NULL',[id])).rows[0];if(!media)throw new HttpError(404,'Mídia indisponível.');
  return new Response(null,{status:302,headers:{Location:await signedObject(media.object_key,60,false),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
});}
