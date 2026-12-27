# Contexto do projeto — 4 de dezembro de 2026

O repositório correto é a subpasta `AXIS/` do workspace. O repositório externo contém um gitlink para este site e outro para VideoCliper. O trabalho permanece no site; os aplicativos não foram modificados.

## Estado inicial observado

- Next.js 16.2.9, React 19, App Router, TypeScript e JavaScript, Tailwind 4, Framer Motion, GSAP e Lucide.
- Rotas existentes: `/`, `/astock`, `/axisclipes`, `/termos` e `/privacidade`.
- Portfólio e conteúdo estavam em arquivos de `src/data/`. Não havia banco, autenticação, APIs comerciais nem configuração R2 no site.
- Astock estava com distribuição pública em preparação. Não foi encontrado contrato de integração de licenciamento neste repositório.
- Hospedagem declarada: Vercel. Configurações reais da conta e do domínio não foram acessadas.
- HEAD inicial do site: `ad05ad1`. Existiam alterações locais no Astock, navegação, imagens, dependências e testes. Foram preservadas.

## Preservação

Branch: `feat/axis-commerce-admin`. Referência de recuperação: `checkpoint/before-commerce-20261204`.

Patches do índice e da árvore de trabalho, inventário inicial e ZIP dos arquivos locais estão em `../.cache/axis-commerce-recovery-20261204/`. A referência Git não contém as alterações locais preexistentes; o ZIP e os patches são necessários para recuperá-las. Não usar `reset --hard`.

## Arquitetura adicionada

`app/admin` consome exclusivamente APIs autorizadas em `app/api/admin`. `src/server/auth.ts` centraliza autenticação por senha, sessões e autorização; `src/server/admin-google.ts` faz o login do painel com a conta Google autorizada (23/12/2026). Por instrução do proprietário em 5/12/2026, códigos de autenticador foram removidos do cadastro, login e reautenticação. `contracts.ts` valida entradas; `catalog.ts` separa rascunho e publicação. O layout público recebe somente snapshots publicados, consultados no servidor por requisição.

PostgreSQL com `pg` fornece transações, locks, constraints e migrations versionadas em `db/migrations`. O desenvolvimento usa um container exclusivo, `axis-site-commerce-dev`, na interface local e porta 55432, com volume persistente. Os serviços existentes dos aplicativos não foram reutilizados.

`providers.ts` encapsula os SDKs oficiais Stripe e Mercado Pago. `orders.ts` controla valores, snapshots financeiros, transações remotas, estados, reembolsos e permissões de download. `storage.ts` usa S3/R2 privado. `recovery.ts` mantém recuperação de compra, outbox de e-mail e reconciliação limitada por orçamento de execução.

As rotas administrativas são separadas do bundle público. O código mantém a stack e as páginas existentes. Produção e cobranças reais permanecem desativadas.
