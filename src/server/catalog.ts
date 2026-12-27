import { randomUUID } from 'node:crypto';
import { databaseConfigured, query, transaction } from './db';
import { productSchema, contactsSchema, providerSettingsSchema, contentSchema, defaultProviders, type ProductData } from './contracts';
import { audit, HttpError } from './security';
import type { PoolClient } from 'pg';
import { cache } from 'react';
import type { Metadata } from 'next';

async function validateMediaReferences(data:unknown,client:PoolClient){
  const ids=[...new Set([...JSON.stringify(data).matchAll(/\/api\/media\/([0-9a-f-]{36})/g)].map(match=>match[1]))];
  if(ids.length){const found=await query('SELECT id FROM media WHERE id=ANY($1::uuid[]) AND deleted_at IS NULL',[ids],client);
    if(found.rowCount!==ids.length)throw new HttpError(409,'Uma mídia foi excluída. Recarregue a biblioteca antes de publicar.');}
}

export const publicState=cache(async function publicState() {
  if(!databaseConfigured()) return null;
  const [products,settings]=await Promise.all([
    query('SELECT id,published_data AS data FROM products WHERE published_data IS NOT NULL AND archived_at IS NULL ORDER BY position,id'),
    query("SELECT key,published FROM site_settings WHERE key IN ('content','contacts')")
  ]);
  return {products:products.rows,settings:Object.fromEntries(settings.rows.map(row=>[row.key,row.published]))};
});
export async function providerSettings() {
  const row=(await query("SELECT published FROM site_settings WHERE key='payments'")).rows[0];
  return row ? providerSettingsSchema.parse(row.published) : defaultProviders;
}
export async function managedProductMetadata(slug:string,fallback:Metadata):Promise<Metadata>{
  const state=await publicState();const data=state?.products.find(row=>row.data.slug===slug)?.data;if(!data)return fallback;
  const title=data.seoTitle&&data.seoTitle!==data.name?data.seoTitle:fallback.title;
  const description=data.seoDescription&&data.seoDescription!==data.description['pt-BR']?data.seoDescription:fallback.description;
  return {...fallback,title,description,openGraph:{...fallback.openGraph,title,description},twitter:{...fallback.twitter,title,description},
    ...(data.icon?{icons:{icon:data.icon}}:{})};
}
export async function saveProduct(adminId:string,input:unknown,id?:string,revision?:number,publish=false) {
  const data=productSchema.parse(input);
  return transaction(async client=>{
    await query('SELECT pg_advisory_xact_lock(83573916)',[],client);
    await validateMediaReferences(data,client);
    const productId=id||randomUUID();
    const row=id?(await query('SELECT * FROM products WHERE id=$1 FOR UPDATE',[id],client)).rows[0]:null;
    if(id && !row) throw new HttpError(404,'Produto não encontrado.');
    if(row && row.revision!==revision) throw new HttpError(409,'Produto alterado em outra aba. Recarregue antes de salvar.');
    if(row && row.slug!==data.slug) throw new HttpError(400,'O endereço de produto existente deve ser preservado. Duplique para criar outro endereço.');
    const conflict=await query('SELECT id FROM products WHERE slug=$1 AND id<>$2',[data.slug,productId],client);
    if(conflict.rowCount) throw new HttpError(409,'Este slug já está em uso.');
    const published=publish?JSON.stringify(data):null;
    if(row) {
      await query('INSERT INTO revisions(id,resource,resource_id,data,administrator_id) VALUES($1,\'product\',$2,$3,$4)',[randomUUID(),productId,JSON.stringify(row.data),adminId],client);
      await query(`UPDATE products SET data=$1,published_data=CASE WHEN $2::boolean THEN $3::jsonb ELSE published_data END,
        revision=revision+1,updated_at=now() WHERE id=$4`,[JSON.stringify(data),publish,published,productId],client);
    } else await query('INSERT INTO products(id,slug,data,published_data,position) VALUES($1,$2,$3,$4,(SELECT COALESCE(max(position),-1)+1 FROM products))',[productId,data.slug,JSON.stringify(data),published],client);
    await audit(adminId,publish?'product.published':'product.saved',productId,{},client);
    return {id:productId,revision:(row?.revision||0)+1};
  });
}
export async function productAction(adminId:string,id:string,action:string,revision:number) {
  return transaction(async client=>{
    const row=(await query('SELECT * FROM products WHERE id=$1 FOR UPDATE',[id],client)).rows[0];
    if(!row) throw new HttpError(404,'Produto não encontrado.');
    if(row.revision!==revision) throw new HttpError(409,'Produto alterado. Recarregue a lista.');
    if(action==='duplicate') {
      const data:ProductData={...row.data,name:row.data.name+' (cópia)',slug:row.slug+'-'+randomUUID().slice(0,8)};
      const newId=randomUUID();
      await query('INSERT INTO products(id,slug,data,position) VALUES($1,$2,$3,$4)',[newId,data.slug,JSON.stringify(data),row.position+1],client);
    } else if(action==='archive') await query('UPDATE products SET archived_at=now(),revision=revision+1 WHERE id=$1',[id],client);
    else if(action==='unpublish') await query('UPDATE products SET published_data=NULL,revision=revision+1 WHERE id=$1',[id],client);
    else if(action==='restore') await query('UPDATE products SET archived_at=NULL,revision=revision+1 WHERE id=$1',[id],client);
    else if(action==='delete') {
      const hasOrders=await query('SELECT 1 FROM order_items WHERE product_id=$1 LIMIT 1',[id],client);
      if(hasOrders.rowCount) await query('UPDATE products SET archived_at=now(),revision=revision+1 WHERE id=$1',[id],client);
      else { await query('DELETE FROM product_versions WHERE product_id=$1',[id],client); await query('DELETE FROM products WHERE id=$1',[id],client); }
    } else throw new HttpError(400,'Ação inválida.');
    await audit(adminId,'product.'+action,id,{},client);
  });
}
export async function saveSettings(adminId:string,key:string,input:unknown,revision:number,publish:boolean) {
  const schemas={contacts:contactsSchema,payments:providerSettingsSchema,content:contentSchema};
  const schema=schemas[key as keyof typeof schemas]; if(!schema) throw new HttpError(404,'Configuração não encontrada.');
  const data=schema.parse(input);
  await transaction(async client=>{
    await query('SELECT pg_advisory_xact_lock(83573916)',[],client);
    await validateMediaReferences(data,client);
    const row=(await query('SELECT * FROM site_settings WHERE key=$1 FOR UPDATE',[key],client)).rows[0];
    if(!row || row.revision!==revision) throw new HttpError(409,'Configuração alterada. Recarregue antes de salvar.');
    await query('INSERT INTO revisions(id,resource,resource_id,data,administrator_id) VALUES($1,\'settings\',$2,$3,$4)',[randomUUID(),key,JSON.stringify(row.draft),adminId],client);
    await query('UPDATE site_settings SET draft=$1,published=CASE WHEN $2 THEN $1::jsonb ELSE published END,revision=revision+1,updated_at=now() WHERE key=$3',[JSON.stringify(data),publish,key],client);
    await audit(adminId,publish?'settings.published':'settings.saved',key,{},client);
  });
}
