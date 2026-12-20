import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
async function main(){
  const [, ,file,key]=process.argv;
  if(!file||!key||!/^installers\/[a-zA-Z0-9/_.-]+$/.test(key)||key.includes('..')||!['.exe','.msi','.dmg','.pkg','.appimage','.zip'].includes(path.extname(file).toLowerCase()))throw new Error('Informe instalador aprovado e chave installers/produto/versão.ext.');
  if(!['R2_ACCOUNT_ID','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY','R2_BUCKET'].every(name=>Boolean(process.env[name])))throw new Error('Configure R2 com bucket privado.');
  const info=await stat(file);if(!info.isFile()||!info.size||info.size>2*1024**3)throw new Error('Arquivo inválido ou maior que 2 GB.');
  const digest=createHash('sha256');for await(const chunk of createReadStream(file))digest.update(chunk);const checksum=digest.digest('hex');
  const client=new S3Client({region:'auto',endpoint:`https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,credentials:{accessKeyId:process.env.R2_ACCESS_KEY_ID!,secretAccessKey:process.env.R2_SECRET_ACCESS_KEY!},maxAttempts:1});
  await client.send(new PutObjectCommand({Bucket:process.env.R2_BUCKET,Key:key,Body:createReadStream(file),ContentLength:info.size,ContentType:'application/octet-stream',ContentDisposition:'attachment',Metadata:{sha256:checksum}}));
  console.log('Arquivo privado enviado. SHA-256:',checksum);console.log('Registre a versão no painel com este checksum.');
}
main().catch(()=>{console.error('Publicação do instalador falhou. Verifique arquivo e configuração privada.');process.exitCode=1;});
