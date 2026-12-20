# Implantação e rollback

**BLOCKED para publicação de produção.** Nenhum deploy, push, cobrança ou reembolso real foi executado. A aprovação do proprietário só deve ocorrer após fechar a matriz de pendências.

## Ambientes

Mantenha Vercel com raiz nesta pasta do site. Desenvolvimento, Preview e produção precisam de bancos, credenciais de pagamentos, buckets e chaves separados. `SITE_URL` deve coincidir com a origem do ambiente para CSRF. Não reutilize dados reais nos testes.

O PostgreSQL deve suportar conexões TLS verificadas e pool limitado. Configure `DATABASE_URL` no servidor, com usuário de aplicação sem privilégios de superusuário. O usuário de migrations precisa de DDL; separe-o do usuário de aplicação. Use privilégios mínimos para tabelas e sequências, mantenha o trigger append-only da auditoria e restrinja acesso operacional ao banco.

O bucket R2 é privado, sem domínio público para instaladores. Use credencial restrita ao bucket e mantenha os objetos em `media/` e `installers/`. Verifique política, CORS, região, criptografia e backups diretamente no provedor antes do aceite.

## Verificações de Preview

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test:commerce
npm.cmd run build
```

O teste de comércio exige banco local isolado e executa backup/restauração em schemas temporários. Não aponte esse comando a banco remoto. Para E2E, prepare schema sintético com `scripts/e2e-setup.ts`, inicie `scripts/e2e-server.ts` e execute `npm.cmd run test:admin`. Leia `QA_REPORT.md`.

Faça backup antes de migrations. Execute `npm.cmd run db:migrate` deliberadamente no banco do ambiente; migrations não executam no build. `db:seed` importa o conteúdo existente sem sobrescrever registros. Crie o administrador por CLI, nunca pela interface pública.

Valide sandbox dos dois provedores, armazenamento, e-mail, expiração de links, recuperação, concorrência e reinício/novo deploy. Confirme CSP com nonce, HTTPS, cookies Secure, ausência de cache administrativo e ausência de chaves no bundle. Configure monitoramento de erros redigidos, pagamentos incertos, cobranças adicionais e outbox esgotada.

Nenhum cron externo foi criado. Se aprovado, agende `/api/maintenance` com `CRON_SECRET`; o worker tem orçamento de 45 segundos, poucas inspeções e tentativas limitadas. Frequência, limites da conta Vercel e custos precisam ser confirmados.

## Backup e restauração

```powershell
npm.cmd run db:backup -- "CAMINHO_PRIVADO_FORA_DO_GIT/axis.dump"
```

Requer `pg_dump` compatível, configurado em `PG_DUMP_BIN`. Segredos passam pelo ambiente do processo, não por argumentos. Guarde backup em armazenamento privado cifrado e restrito; não inclua em Git. Um arquivo parcial não representa backup válido.

Restaure primeiro em banco vazio e isolado com `pg_restore`, usuário adequado e credenciais protegidas. Confira migrations, contagens, constraints, pedidos, auditoria e direitos de acesso. O teste automatizado comprovou dump/restauração em outro schema local, não o serviço gerenciado futuro. Defina retenção, RPO/RTO e automatização com o proprietário.

## Rollback

Desative novas compras nas preferências ou pela barreira comercial, mantendo processamento de webhooks e investigação de pagamentos existentes. Reative o deploy Vercel anterior aprovado pelo procedimento do provedor. As migrations são aditivas; o site institucional anterior pode ignorar as tabelas novas sem apagá-las.

Não reverta dados financeiros com `down` destrutivo. Restaure backup em banco separado, compare transações que ocorreram depois do backup e faça reconciliação antes de trocar a origem. Nunca apague pedidos para “resolver” falhas de deploy.

Após a migration 005, use somente versões de código compatíveis com autenticação por senha. Ela revoga sessões e limpa chaves antigas sem alterar hashes ou pedidos; não há `down` automático para reintroduzir chaves aposentadas. O backup local anterior a essa migration foi validado como dump PostgreSQL e permanece fora do Git.

Para recuperação do código local, use a branch de checkpoint e o ZIP/patches descritos em `PROJECT_CONTEXT.md` em uma cópia separada. Não descarte as alterações locais preexistentes.

Custos adicionais contratados nesta execução: nenhum. Compute dinâmico, PostgreSQL gerenciado, R2 e e-mail podem consumir cotas ou gerar cobrança conforme os planos futuros; não foram contratados nem precificados aqui.
