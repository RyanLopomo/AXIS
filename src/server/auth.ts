import { z } from 'zod';
import { query, transaction } from './db';
import { audit, equal, hash, hashPassword, passwordSchema, HttpError, originCheck, rateLimit, requestIdentity, sign, token, verifyPassword } from './security';

export const cookieName = process.env.NODE_ENV === 'production' && process.env.SITE_URL?.startsWith('https:') ? '__Host-axis_session' : 'axis_session';
export const credentials = z.object({email:z.email().max(254).transform(v=>v.trim().toLowerCase()),password:z.string().max(128)}).strict();
const dummy = 'scrypt-v1$00000000000000000000000000000000$' + '0'.repeat(128);
export async function login(request: Request, input: unknown) {
  originCheck(request); const data = credentials.parse(input);
  await rateLimit(`login:ip:${requestIdentity(request)}`,20,900);
  await rateLimit(`login:account:${data.email}`,8,900);
  const result = await query('SELECT * FROM administrators WHERE email=$1 AND active=true',[data.email]);
  const admin = result.rows[0]; const passwordValid = await verifyPassword(data.password,admin?.password_hash || dummy);
  if(!admin || !passwordValid) {
    await audit(null,'auth.failed','login'); throw new HttpError(401,'Credenciais inválidas.');
  }
  if(!passwordSchema.safeParse(data.password).success){
    await audit(admin.id,'auth.password_reset_required','administrator');
    throw new HttpError(428,'Atualize sua senha pelo procedimento de recuperação administrativa antes de entrar.');
  }
  const raw = token();
  const upgradedHash=admin.password_hash.startsWith('scrypt$')?await hashPassword(data.password):null;
  try{await transaction(async client=>{
    const current = await query('SELECT id FROM administrators WHERE id=$1 AND password_hash=$2 AND active=true FOR UPDATE',[admin.id,admin.password_hash],client);
    if(!current.rowCount) throw new HttpError(401,'Credenciais inválidas.');
    if(upgradedHash){await query('UPDATE administrators SET password_hash=$1 WHERE id=$2 AND password_hash=$3',[upgradedHash,admin.id,admin.password_hash],client);
      await query('UPDATE password_history SET password_hash=$1 WHERE administrator_id=$2 AND password_hash=$3',[upgradedHash,admin.id,admin.password_hash],client);}
    await query("INSERT INTO sessions(token_hash,administrator_id,expires_at) VALUES($1,$2,now()+interval '8 hours')",[hash(raw),admin.id],client);
    await audit(admin.id,'auth.login','session',{},client);
  });}catch(error){if(error instanceof HttpError&&error.status===401)await audit(null,'auth.failed','login');throw error;}
  return raw;
}
export function sessionCookie(raw: string, maxAge = 28800) {
  const secure = process.env.SITE_URL?.startsWith('https:') ? '; Secure' : '';
  return `${cookieName}=${raw}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}
function readCookie(request: Request) {
  const raw = request.headers.get('cookie')?.split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  return raw && /^[A-Za-z0-9_-]{43}$/.test(raw) ? raw : '';
}
export async function authorize(request: Request, mutation = false, recent = false) {
  const raw = readCookie(request);
  if(!raw) throw new HttpError(401,'Entre no painel para continuar.');
  const result = await query(`SELECT s.*,a.email FROM sessions s JOIN administrators a ON a.id=s.administrator_id
    WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>now() AND a.active=true`,[hash(raw)]);
  const session = result.rows[0];
  if(!session) throw new HttpError(401,'Sessão encerrada. Entre novamente.');
  if(mutation) { originCheck(request); if(!equal(request.headers.get('x-csrf-token')||'',sign('csrf:'+raw))) throw new HttpError(403,'Atualize o painel e tente novamente.'); }
  if(recent && Date.now()-new Date(session.authenticated_at).getTime()>300000) throw new HttpError(428,'Confirme sua senha para continuar.');
  return { id:session.administrator_id as string,email:session.email as string,hash:hash(raw),csrf:sign('csrf:'+raw) };
}
export async function reauthenticate(request: Request, input: unknown) {
  const session = await authorize(request,true); const data = credentials.omit({email:true}).parse(input);
  await rateLimit('reauth:'+session.id,5,900);
  const admin = (await query('SELECT * FROM administrators WHERE id=$1 AND active=true',[session.id])).rows[0];
  const valid = await verifyPassword(data.password,admin?.password_hash||dummy);
  if(!admin||!valid) { await audit(session.id,'auth.reauth_failed','session'); throw new HttpError(401,'Credenciais inválidas.'); }
  try{await transaction(async client=>{
    const current = await query('SELECT id FROM administrators WHERE id=$1 AND password_hash=$2 AND active=true FOR UPDATE',[session.id,admin.password_hash],client);
    if(!current.rowCount)throw new HttpError(401,'Credenciais inválidas.');
    const updated=await query('UPDATE sessions SET authenticated_at=now() WHERE token_hash=$1 AND administrator_id=$2 AND revoked_at IS NULL AND expires_at>now() RETURNING token_hash',[session.hash,session.id],client);
    if(!updated.rowCount)throw new HttpError(401,'Sessão encerrada. Entre novamente.');
    await audit(session.id,'auth.reauthenticated','session',{},client);
  });}catch(error){if(error instanceof HttpError&&error.status===401)await audit(session.id,'auth.reauth_failed','session');throw error;}
}
