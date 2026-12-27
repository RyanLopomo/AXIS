import { readdir, readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { z } from 'zod';
import { database, databaseConfigured, query, transaction } from '../src/server/db';
import { hashPassword, passwordMinLength, passwordSchema, secretKey, verifyPassword, audit } from '../src/server/security';
import { setAdminGoogle } from '../src/server/admin-google';
import { portfolioItems } from '../src/data/portfolio';
import { translations } from '../src/data/translations';
import { institutionalData } from '../src/config/institutionalData';
import { DEFAULT_SEO_DESCRIPTION, DEFAULT_SEO_TITLE } from '../src/config/siteMetadata';
import { astockPageCopy } from '../src/data/astockPageCopy';
import { axisClipesPageCopy } from '../src/data/axisClipesPageCopy';
import { defaultProviders, productSchema } from '../src/server/contracts';

const command=process.argv[2];
class CliError extends Error {}
let stage='inicialização';
function safeFailure(error:unknown) {
  if(error instanceof CliError)return error.message;
  const code=typeof error==='object'&&error!==null&&'code' in error?String(error.code):'';
  const messages:Record<string,string>={
    ECONNREFUSED:'PostgreSQL indisponível. Inicie o banco local e tente novamente.',
    ENOTFOUND:'Servidor do banco não encontrado. Confira DATABASE_URL no arquivo local.',
    ETIMEDOUT:'A conexão com o banco excedeu o tempo limite.',
    '28P01':'O banco recusou a autenticação. Confira DATABASE_URL sem compartilhar seu conteúdo.',
    '3D000':'O banco configurado não existe.',
    '42P01':'Faltam tabelas no banco. Execute npm.cmd run db:migrate antes do cadastro.',
    '42501':'O usuário do banco não tem as permissões necessárias.',
    '23505':'Já existe um registro com esses dados. Nenhuma alteração foi confirmada.',
    '57014':'O banco excedeu o tempo limite da operação. Tente novamente quando estiver disponível.'
  };
  return messages[code]||`Falha na etapa de ${stage}. Confira a configuração local. Nenhum segredo é exibido.`;
}
async function hiddenPassword(prompt=`Senha exclusiva (${passwordMinLength} a 128 caracteres, entrada oculta): `) {
  process.stdout.write(prompt);
  return new Promise<string>((resolve,reject)=>{
    let value='';const wasRaw=Boolean(process.stdin.isRaw);process.stdin.setRawMode(true);process.stdin.resume();
    const listener=(bytes:Buffer)=>{for(const char of bytes.toString()){
      if(char==='\u0003'){cleanup();reject(new CliError('Cadastro cancelado. Nenhuma alteração foi confirmada.'));return;}
      if(char==='\r'||char==='\n'){cleanup();resolve(value);return;}
      if(char==='\u007f'||char==='\b')value=value.slice(0,-1);else value+=char;
    }};
    function cleanup(){process.stdin.setRawMode(wasRaw);process.stdin.off('data',listener);process.stdin.pause();process.stdout.write('\n');}
    process.stdin.on('data',listener);
  });
}
async function migrate() {
  await transaction(async client=>{
    await query("SELECT pg_advisory_xact_lock(83573914)",[],client);
    await query('CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())',[],client);
    const {hash}=await import('../src/server/security');
    for(const file of (await readdir('db/migrations')).filter(v=>v.endsWith('.sql')).sort()) {
      const sql=await readFile('db/migrations/'+file,'utf8');
      const existing=(await query('SELECT checksum FROM schema_migrations WHERE name=$1',[file],client)).rows[0];
      if(existing) {if(existing.checksum!==hash(sql)) throw new CliError('Uma migration aplicada foi alterada. Restaure seu conteúdo original antes de continuar.');continue;}
      await query(sql,[],client); await query('INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)',[file,hash(sql)],client);
      console.log('Applied:',file);
    }
  });
}
async function seed() {
  await transaction(async client=>{
    for(const [index,item] of portfolioItems.entries()) {
      const slug=item.href.startsWith('/')?item.href.slice(1):item.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-');
      const data=productSchema.parse({name:item.title,slug,description:item.description,fullDescription:item.fullDescription,
        category:item.category,image:item.image,logo:'',icon:'',href:item.href,features:[],gallery:[],videos:[],
        requirements:'',recommendedRequirements:'',platforms:[],version:'',changelog:'',demoUrl:'',documentationUrl:'',
        price:0,salePrice:null,mode:item.href.startsWith('/')?'development':'inquiry',available:false,
        developmentStatus:'',seoTitle:item.title,seoDescription:item.description['pt-BR'],buttonLabel:'Ver projeto',buttonAction:'details',
        providers:[],...('imagesByTheme' in item?{imagesByTheme:item.imagesByTheme}:{}),...('transitionName' in item?{transitionName:item.transitionName}:{})});
      await query('INSERT INTO products(id,slug,data,published_data,position) VALUES($1,$2,$3,$3,$4) ON CONFLICT(slug) DO NOTHING',[randomUUID(),slug,JSON.stringify(data),item.href==='/astock'?0:index+1],client);
    }
    const settings={contacts:{commercialWhatsAppNumber:institutionalData.commercialWhatsAppNumber,whatsappMessage:'',phone:'',commercialEmail:institutionalData.privacyEmail,supportEmail:institutionalData.privacyEmail,privacyEmail:institutionalData.privacyEmail,socials:[]},
      content:{translations,productPages:{astock:astockPageCopy,axisclipes:axisClipesPageCopy},banner:'',bannerUrl:'',bannerImage:'',bannerAlt:'',bannerVideo:'',faqs:[],supportNotice:'',seoTitle:DEFAULT_SEO_TITLE,seoDescription:DEFAULT_SEO_DESCRIPTION},payments:defaultProviders};
    for(const [key,value] of Object.entries(settings)) await query('INSERT INTO site_settings(key,draft,published) VALUES($1,$2,$2) ON CONFLICT(key) DO NOTHING',[key,JSON.stringify(value)],client);
  }); console.log('Existing portfolio and content imported without overwrite.');
}
async function administrator(recover=false) {
  stage='terminal';
  if(!process.stdin.isTTY||!process.stdout.isTTY||typeof process.stdin.setRawMode!=='function') throw new CliError('Abra um PowerShell interativo e execute o comando diretamente, sem pipe ou redirecionamento.');
  stage='configuração';
  if(!databaseConfigured())throw new CliError('Configure DATABASE_URL no arquivo .env.local antes do cadastro.');
  try{secretKey();}catch{throw new CliError('Configure AXIS_SECRET com 32 bytes aleatórios em base64 no arquivo .env.local.');}
  stage='banco';
  if(!recover&&(await query('SELECT 1 FROM administrators LIMIT 1')).rowCount)throw new CliError('Administrador já existe. Entre no painel ou use npm.cmd run admin:recover.');
  stage='e-mail';
  const rl=createInterface({input:process.stdin,output:process.stdout});
  const email=(await rl.question('E-mail administrativo: ')).trim().toLowerCase();
  if(!z.email().max(254).safeParse(email).success){rl.close();throw new CliError('E-mail inválido. Confira o formato e execute o cadastro novamente.');}
  // Password is read by the terminal with echo disabled, outside readline.
  rl.close();
  stage='senha';
  let password='';
  for(let attempt=0;attempt<3;attempt++){
    const candidate=await hiddenPassword();
    if(passwordSchema.safeParse(candidate).success){
      const confirmation=await hiddenPassword('Confirme a senha (entrada oculta): ');
      if(candidate===confirmation){password=candidate;break;}
      console.error('As senhas não coincidem. Digite novamente.');continue;
    }
    console.error(candidate.length<passwordMinLength?`Senha recusada: use pelo menos ${passwordMinLength} caracteres.`:candidate.length>128?'Senha recusada: o limite é 128 caracteres.':'Senha recusada: evite palavras comuns como "senha" e "password", sequências e padrões repetidos.');
  }
  if(!password)throw new CliError('Senha não aceita após três tentativas. Execute o cadastro novamente com uma frase longa e exclusiva.');
  const passwordHash=await hashPassword(password);
  stage='gravação da conta';
  await transaction(async client=>{
    await query('SELECT pg_advisory_xact_lock(83573917)',[],client);
    const exists=(await query('SELECT * FROM administrators WHERE email=$1 FOR UPDATE',[email],client)).rows[0];
    if(!recover && (await query('SELECT 1 FROM administrators LIMIT 1',[],client)).rowCount) throw new CliError('Administrador já existe. Use npm.cmd run admin:recover.');
    if(recover && !exists) throw new CliError('Conta não encontrada. Confira o e-mail administrativo.');
    const history=exists?(await query('SELECT password_hash FROM password_history WHERE administrator_id=$1 ORDER BY created_at DESC LIMIT 10',[exists.id],client)).rows:[];
    for(const row of history) if(await verifyPassword(password,row.password_hash)) throw new CliError('Senha já utilizada. Repita a recuperação com uma senha exclusiva.');
    const id=exists?.id||randomUUID();
    if(exists) {await query('UPDATE administrators SET password_hash=$1,active=true WHERE id=$2',[passwordHash,id],client);await query('UPDATE sessions SET revoked_at=now() WHERE administrator_id=$1',[id],client);}
    else await query('INSERT INTO administrators(id,email,password_hash) VALUES($1,$2,$3)',[id,email,passwordHash],client);
    await query('INSERT INTO password_history(administrator_id,password_hash) VALUES($1,$2)',[id,passwordHash],client);
    await audit(id,recover?'auth.offline_recovery':'auth.bootstrap','administrator',{},client);
  }); console.log('Administrador salvo. Entre no painel com seu e-mail e senha.');
}
// Autoriza, troca ou remove a conta Google que entra no painel.
async function administratorGoogle() {
  stage='terminal';
  if(!process.stdin.isTTY||!process.stdout.isTTY) throw new CliError('Abra um PowerShell interativo e execute o comando diretamente, sem pipe ou redirecionamento.');
  if(!databaseConfigured())throw new CliError('Configure DATABASE_URL no arquivo .env.local antes de continuar.');
  stage='banco';
  const admins=(await query('SELECT id,email,google_email FROM administrators ORDER BY created_at')).rows;
  if(!admins.length)throw new CliError('Nenhum administrador cadastrado. Execute npm.cmd run admin:create antes.');
  const rl=createInterface({input:process.stdin,output:process.stdout});
  try{
    let admin:typeof admins[number]|undefined=admins[0];
    if(admins.length>1){const email=(await rl.question('E-mail da conta administrativa: ')).trim().toLowerCase();admin=admins.find(row=>row.email===email);}
    if(!admin)throw new CliError('Conta não encontrada. Confira o e-mail administrativo.');
    console.log(`Conta administrativa: ${admin.email}. Google autorizado: ${admin.google_email||'nenhum'}.`);
    const answer=(await rl.question('E-mail do Google que pode entrar (digite REMOVER para retirar o acesso; Enter cancela): ')).trim();
    if(!answer)throw new CliError('Nenhuma alteração foi feita.');
    const remove=answer==='REMOVER';
    if(!remove&&!z.email().max(254).safeParse(answer).success)throw new CliError('E-mail inválido. Nenhuma alteração foi feita.');
    stage='gravação da conta';
    await setAdminGoogle(admin.id,remove?null:answer);
    console.log(remove?'Acesso com Google retirado e sessões encerradas. A senha continua valendo.':'Conta Google autorizada e sessões encerradas. Entre com ela em até 1 hora para concluir o vínculo.');
  }finally{rl.close();}
}
async function main() {try {
  stage=command==='migrate'?'migrations':command==='seed'?'importação do conteúdo':'inicialização';
  if(command==='migrate') await migrate(); else if(command==='seed') await seed();
  else if(command==='create-admin') await administrator(); else if(command==='recover-admin') await administrator(true);
  else if(command==='google-admin') await administratorGoogle();
  else throw new CliError('Use migrate, seed, create-admin, recover-admin ou google-admin.');
} finally { if(databaseConfigured())await database().end(); }}
main().catch(error=>{console.error(safeFailure(error));process.exitCode=1;});
