# Guia administrativo

## Primeiro administrador

No terminal local, entre na pasta do site. Copie `.env.example` para `.env.local` sem sobrescrever uma configuração existente. Defina um PostgreSQL persistente e uma chave `AXIS_SECRET` de 32 bytes aleatórios em base64. Guarde a chave em cofre e backup protegido; ela assina autorizações e protege tokens de recuperação. O acesso administrativo usa a conta Google autorizada ou e-mail e senha, sem aplicativo autenticador.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run admin:create
```

O comando exige terminal interativo e solicita e-mail, senha e confirmação da senha, ambas sem eco. A conta é gravada após as duas senhas coincidirem. Não existe cadastro público nem senha padrão. Um segundo bootstrap é bloqueado.

Use senha exclusiva de 10 a 128 caracteres. Padrões comuns/repetidos e palavras como "senha" e "password" são rejeitados; recuperação offline verifica histórico de senhas. O terminal explica a recusa ou divergência e permite até três tentativas. Entrada e saída precisam ser interativas: não use pipes nem redirecione a saída para arquivo. A conta local de desenvolvimento ainda precisa ser criada pelo proprietário; credenciais dos screenshots pertencem exclusivamente ao schema sintético de testes.

## Entrar com Google

1. No Google Cloud, crie um cliente OAuth do tipo "Aplicativo da Web" e cadastre os endereços de retorno exatos: `<SITE_URL>/api/admin/google/callback` (painel) e `<SITE_URL>/api/auth/google/callback` (clientes do minijogo).
2. Preencha `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no `.env.local`. Sem eles, o botão não aparece e a senha continua funcionando.
3. Com a conta administrativa já criada, autorize o Gmail e faça o primeiro acesso logo em seguida:

```powershell
npm.cmd run db:migrate
npm.cmd run admin:google
```

O primeiro acesso precisa acontecer em até 1 hora (depois disso, repita o comando) e grava o identificador fixo da conta Google; depois disso só ele vale, mesmo que o e-mail mude. O e-mail precisa ser `@gmail.com` ou de um domínio Google Workspace. O mesmo comando troca a conta ou a retira (`REMOVER`), encerrando as sessões abertas. Recuperar a senha com `admin:recover` não retira o acesso do Google: se a conta Google for invadida, execute `admin:google` e responda `REMOVER`.

Mantenha a verificação em duas etapas ligada na conta Google: o painel não consegue conferir isso.

## Operação

Abra `/admin`. Use "Entrar com Google" ou e-mail e senha. Sessões duram até oito horas e podem ser encerradas individualmente ou em conjunto em Segurança. Operações sensíveis exigem confirmação da senha do painel, também para quem entrou com Google, com validade de cinco minutos. Tentativas de login e de confirmação são limitadas no servidor.

A migration `005_password_only_admin.sql` remove as chaves antigas e revoga sessões existentes. Senhas, produtos e histórico financeiro são preservados. As colunas antigas ficam nulas para manter compatibilidade com o histórico imutável das migrations; não são usadas na autenticação. Senhas antigas fora da política atual exigem `admin:recover`, com mensagem explícita, antes de entrar.

Produtos possuem rascunho e publicação separados. “Salvar rascunho” não altera o público. Use “Prévia” e “Publicar produto”. Produtos vendidos são arquivados em vez de apagar o histórico. O endereço de produto existente é preservado; duplique para criar outro slug. Setas alteram a ordem do portfólio.

Na Biblioteca, envie, arraste ou cole imagens. Máximo de 4 MB por arquivo; imagens aceitas são convertidas em WebP. Vídeos MP4/WebM precisam conter trilhas e pacotes válidos. SVG, HTML, executáveis e arquivos incompatíveis são rejeitados. Copie a URL da biblioteca para os campos do produto. Mídia referenciada permanece protegida contra exclusão.

Em Conteúdo, abra a seção e o idioma. Textos das páginas existentes, rodapé, avisos, FAQ e SEO são editáveis. HTML é exibido como texto. Contatos e redes têm fonte central, publicação e ordem. Histórico restaura uma versão como rascunho; revise antes de publicar.

Campos permanecem na aba quando uma operação falha. Sessão expirada abre renovação sem desmontar a edição. Ao sair com alterações, revise a confirmação. Fechar o navegador ou descartar a confirmação elimina dados que nunca foram salvos; salve rascunhos para proteção durável.

## Instaladores e distribuição

O bucket R2 deve permanecer privado. Upload de instalador é separado do upload de mídia e requer artefato aprovado pelo responsável:

```powershell
npm.cmd run release:upload -- "CAMINHO_DO_INSTALADOR" "installers/produto/versao.exe"
```

O comando calcula SHA-256 do arquivo real e o grava na metadata do objeto. Registre versão, chave e checksum no painel após reautenticação. A disponibilidade é independente da publicação do produto. Links pagos exigem compra confirmada; links assinados expiram em 60 segundos. Não representam proteção infalível contra cópia.

## Recuperação administrativa

```powershell
npm.cmd run admin:recover
```

Exige acesso operacional ao banco e ao terminal protegido. Troca a senha após confirmação, verifica o histórico de senhas e revoga sessões existentes. Não há endpoint público de recuperação de administrador. Registre o procedimento no plano operacional e mantenha acesso ao banco restrito.

Não troque `AXIS_SECRET` sem plano de migração: tokens de recuperação e autorizações dependem dela. Uma rotação exige tratar tokens pendentes, revogar sessões e migrar autorizações existentes. Esse procedimento precisa ser ensaiado antes de produção.
