import { randomUUID } from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { fileTypeFromBuffer } from 'file-type';
import sharp from 'sharp';
import { Input, BufferSource, MP4, WEBM, EncodedPacketSink } from 'mediabunny';
import { query } from './db';
import { hash, HttpError } from './security';

export function storageConfigured() { return ['R2_ACCOUNT_ID','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY','R2_BUCKET'].every(key=>Boolean(process.env[key])); }
function storage() {
  if(!storageConfigured()) throw new HttpError(503,'Armazenamento privado ainda não configurado.');
  if(!/^[a-f0-9]{32}$/.test(process.env.R2_ACCOUNT_ID!)) throw new HttpError(503,'Configuração de armazenamento inválida.');
  return new S3Client({region:'auto',endpoint:`https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials:{accessKeyId:process.env.R2_ACCESS_KEY_ID!,secretAccessKey:process.env.R2_SECRET_ACCESS_KEY!},maxAttempts:2,
    requestHandler:{connectionTimeout:4000,requestTimeout:15000}});
}
export async function validateMedia(bytes:Buffer,name:string,declared:string) {
  if(bytes.length>4*1024*1024 || !bytes.length) throw new HttpError(413,'Envie arquivos de até 4 MB.');
  const actual=await fileTypeFromBuffer(bytes);
  const allow:Record<string,string[]>={'image/jpeg':['jpg','jpeg'],'image/png':['png'],'image/webp':['webp'],'video/mp4':['mp4'],'video/webm':['webm']};
  const ext=name.toLowerCase().split('.').pop()||'';
  if(!actual || !allow[actual.mime]?.includes(ext) || declared!==actual.mime) throw new HttpError(400,'Tipo, extensão ou conteúdo do arquivo inválido.');
  if(actual.mime.startsWith('image/')) {
    try { const converted=await sharp(bytes,{limitInputPixels:24000000,failOn:'warning'}).rotate().resize({width:2560,height:2560,fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer(); return {bytes:converted,mime:'image/webp',ext:'webp'}; }
    catch {throw new HttpError(400,'Imagem inválida ou excessivamente grande.');}
  }
  // Parse tracks and encoded samples, rather than accepting container magic alone.
  const input=new Input({source:new BufferSource(bytes),formats:[MP4,WEBM]});
  try {
    const tracks=await input.getVideoTracks();if(!tracks.length||tracks.length>2)throw new Error('Invalid tracks');
    for(const track of tracks){
      if(track.displayWidth<=0||track.displayHeight<=0||track.displayWidth*track.displayHeight>16777216)throw new Error('Invalid dimensions');
      let count=0;
      for await(const packet of new EncodedPacketSink(track).packets()){
        if(!packet.data.length||!Number.isFinite(packet.timestamp)||packet.timestamp>3600||++count>60000)throw new Error('Invalid packet');
      }
      if(!count)throw new Error('Empty video');
    }
  } catch{throw new HttpError(400,'Vídeo inválido, incompleto ou fora dos limites.');}
  finally{input.dispose();}
  return {bytes,mime:actual.mime,ext:actual.ext};
}
export async function uploadMedia(file:File,alt:string) {
  const validated=await validateMedia(Buffer.from(await file.arrayBuffer()),file.name,file.type);
  const id=randomUUID();const key=`media/${id}.${validated.ext}`; const checksum=hash(validated.bytes);
  await storage().send(new PutObjectCommand({Bucket:process.env.R2_BUCKET,Key:key,Body:validated.bytes,ContentType:validated.mime,
    ContentDisposition:'attachment',Metadata:{sha256:checksum}}));
  try {await query('INSERT INTO media(id,object_key,name,mime,size,sha256,alt) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,key,file.name.slice(0,200),validated.mime,validated.bytes.length,checksum,alt]);}
  catch(error) {await storage().send(new DeleteObjectCommand({Bucket:process.env.R2_BUCKET,Key:key})).catch(()=>{});throw error;}
  return {id,url:`/api/media/${id}`,sha256:checksum};
}
export async function signedObject(key:string,seconds=60,download=true) {
  if(!/^(media|installers)\/[a-zA-Z0-9/_.-]+$/.test(key) || key.includes('..')) throw new HttpError(400,'Arquivo inválido.');
  return getSignedUrl(storage(),new GetObjectCommand({Bucket:process.env.R2_BUCKET,Key:key,
    ResponseContentDisposition:download?'attachment':undefined}),{expiresIn:seconds});
}
export async function verifyInstaller(key:string,sha256:string) {
  if(!/^installers\/[\w/.-]+$/.test(key)||key.includes('..')) throw new HttpError(400,'Chave inválida.');
  const info=await storage().send(new HeadObjectCommand({Bucket:process.env.R2_BUCKET,Key:key}));
  if(info.Metadata?.sha256!==sha256) throw new HttpError(400,'Checksum não confirmado no armazenamento.');
}
export async function deleteMediaObject(key:string) {await storage().send(new DeleteObjectCommand({Bucket:process.env.R2_BUCKET,Key:key}));}
