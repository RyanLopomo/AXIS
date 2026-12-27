import { createHash, createHmac, randomBytes, timingSafeEqual, scrypt as scryptCallback, createCipheriv, createDecipheriv } from 'node:crypto';
import { z } from 'zod';
import { query, type transaction } from './db';

const scrypt = (password:string,salt:string,cost=131072) => new Promise<Buffer>((resolve,reject)=>scryptCallback(password,salt,64,
  {N:cost,r:8,p:1,maxmem:256*1024*1024},(error,key)=>error?reject(error):resolve(key)));
export const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');
export const token = () => randomBytes(32).toString('base64url');
export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
export function secretKey() {
  const value = process.env.AXIS_SECRET;
  if (!value || Buffer.from(value, 'base64').length !== 32) throw new HttpError(503, 'Configuração de segurança pendente.');
  return Buffer.from(value, 'base64');
}
export const sign = (value: string) => createHmac('sha256', secretKey()).update(value).digest('base64url');
export function equal(a: string, b: string) {
  const left = Buffer.from(a); const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export function encrypt(value: string) {
  const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', secretKey(), iv);
  return Buffer.concat([iv, cipher.update(value), cipher.final(), cipher.getAuthTag()]).toString('base64');
}
export function decrypt(value: string) {
  const bytes = Buffer.from(value, 'base64'); const cipher = createDecipheriv('aes-256-gcm', secretKey(), bytes.subarray(0,12));
  cipher.setAuthTag(bytes.subarray(-16)); return Buffer.concat([cipher.update(bytes.subarray(12,-16)),cipher.final()]).toString();
}
export const passwordMinLength = 10; // definido pelo proprietário em 27/12/2026 (antes, 15)
export const passwordSchema = z.string().min(passwordMinLength).max(128).refine(value =>
  !/(password|senha|123456|qwerty|administra|letmein|welcome)/i.test(value) && new Set(value.toLowerCase().replace(/\s/g,'')).size>=5 && !/^(.{1,8})\1+$/.test(value),
  'Escolha uma senha longa e exclusiva, sem padrões repetidos.');
export async function hashPassword(password: string) {
  passwordSchema.parse(password); const salt = randomBytes(16).toString('hex');
  const key = await scrypt(password, salt);
  return `scrypt-v1$${salt}$${key.toString('hex')}`;
}
export async function verifyPassword(password: string, stored: string) {
  const [version, salt, expected] = stored.split('$');
  if (!['scrypt','scrypt-v1'].includes(version) || !/^[a-f0-9]{32}$/.test(salt||'') || !/^[a-f0-9]{128}$/.test(expected||'') || password.length > 128) return false;
  const key = await scrypt(password, salt, version==='scrypt'?32768:131072);
  return equal(key.toString('hex'), expected);
}
export function originCheck(request: Request) {
  const expected = process.env.SITE_URL;
  if (!expected || request.headers.get('origin') !== new URL(expected).origin || request.headers.get('sec-fetch-site') === 'cross-site') {
    throw new HttpError(403, 'Origem não autorizada.');
  }
}
export async function rateLimit(key: string, limit: number, seconds: number) {
  const result = await query(`INSERT INTO rate_limits(key,count,reset_at) VALUES($1,1,now()+$2*interval '1 second')
    ON CONFLICT(key) DO UPDATE SET count=CASE WHEN rate_limits.reset_at<now() THEN 1 ELSE rate_limits.count+1 END,
    reset_at=CASE WHEN rate_limits.reset_at<now() THEN now()+$2*interval '1 second' ELSE rate_limits.reset_at END RETURNING count`, [hash(key),seconds]);
  if (result.rows[0].count > limit) throw new HttpError(429, 'Muitas tentativas. Aguarde antes de tentar novamente.');
}
export function requestIdentity(request: Request) {
  // Only Vercel's overwritten IP header is trusted; arbitrary proxy headers are ignored locally.
  return process.env.VERCEL ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() || 'unknown' : 'local';
}
export async function bodyBytes(request:Request,maximum:number) {
  const reader=request.body?.getReader();const chunks:Uint8Array[]=[];let size=0;
  if (!reader) throw new HttpError(400,'Corpo ausente.');
  while (true) { const {done,value} = await reader.read(); if(done) break; size += value.byteLength;
    if(size > maximum) { await reader.cancel(); throw new HttpError(413,'Conteúdo excede o limite.'); } chunks.push(value); }
  return Buffer.concat(chunks);
}
export async function jsonBody(request: Request, maximum = 262144) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new HttpError(415,'Use application/json.');
  const body=await bodyBytes(request,maximum);
  try { return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(body)); } catch { throw new HttpError(400,'JSON inválido.'); }
}
type Client = Parameters<Parameters<typeof transaction>[0]>[0];
export async function audit(administratorId: string | null, action: string, resource: string, detail: object = {}, client?: Client) {
  await query('INSERT INTO audit_logs(id,administrator_id,action,resource,detail) VALUES(gen_random_uuid(),$1,$2,$3,$4)',[administratorId,action,resource,JSON.stringify(detail)],client);
}
export const privateHeaders = { 'Cache-Control':'private, no-store, max-age=0', 'Pragma':'no-cache', 'Vary':'Cookie', 'X-Robots-Tag':'noindex, nofollow' };
export function respond(data: unknown, status = 200) { return Response.json(data,{ status,headers:privateHeaders }); }
export async function endpoint(run: () => Promise<Response>) {
  try { return await run(); } catch(error) {
    if(error instanceof HttpError) return respond({error:error.message},error.status);
    if(error instanceof z.ZodError) return respond({error:'Confira os campos informados.',fields:error.issues.map(i=>({path:i.path.join('.'),message:i.message}))},400);
    console.error('axis.request.failed'); return respond({error:'Serviço indisponível. Seus dados não foram confirmados. Tente novamente.'},503);
  }
}
