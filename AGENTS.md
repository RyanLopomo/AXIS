# AXIS — instruções do site institucional e comercial

## Escopo e preservação

- Este repositório é o site Next.js da AXIS. Não alterar os repositórios dos aplicativos Astock ou Axis Clipes.
- Preservar alterações locais, identidade visual, rotas `/astock`, `/axisclipes`, `/termos`, `/privacidade` e conteúdo existente.
- Regras lidas: `Desktop/Regras/AGENTS.md`, `AXIS_STANDARDS_PLAYBOOK.md` e `AXIS_Codex_Integracao_Vibe_Coding_Toolkit.md`. Originais permanecem intactos.
- Aplicar segurança e integridade primeiro; acessibilidade, clareza, confiabilidade, desempenho medido e estética em seguida.
- Fazer mudanças incrementais, reutilizar componentes e dependências, evitar serviços pagos e alterações globais.

## Arquitetura e comandos

- Next.js App Router, React, TypeScript/JS, PostgreSQL com `pg`, SDKs oficiais Stripe/Mercado Pago e S3 para R2.
- Código administrativo e credenciais somente no servidor. Toda API administrativa exige autorização, origem e CSRF em mutações.
- Por instrução explícita do proprietário em 23/12/2026, o painel aceita login com a conta Google autorizada pelo terminal (`npm.cmd run admin:google`), e a senha continua como entrada reserva. Operações sensíveis exigem sempre a senha do painel, inclusive para quem entrou com Google, que não oferece reautenticação sob demanda.
- Por instrução explícita do proprietário em 5/12/2026, não há códigos de autenticador no cadastro, login e reautenticação administrativa. Manter senha forte, rate limiting e confirmação de senha em operações sensíveis; não reintroduzir TOTP sem solicitação.
- `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd run test:commerce`, `npm.cmd run test:public`.
- Migrations e bootstrap somente por CLI, em banco explicitamente configurado. Nunca executar automaticamente no build.
- Valores financeiros em centavos inteiros, snapshots de pedidos, transações, locks e chaves de idempotência.
- Publicação de conteúdo usa snapshot distinto do rascunho; dados administrativos não podem ir ao site público.

## Qualidade e interface

- HTML semântico, labels, foco, teclado, contraste e reflow; referência WCAG 2.2 AA. Preferir controles de toque de 44px.
- Estados reais de carregamento, vazio, erro e sucesso. Não inventar métricas, clientes, imagens ou progresso.
- Proteger edições não salvas; impedir duplo envio; validar novamente no backend.
- Aplicar Hick, Fitts, Jakob, proximidade, Miller, Von Restorff, Tesler, Occam, Doherty e prevenção de erros conforme contexto.
- Respeitar movimento reduzido; preservar Liquid Glass existente. Não acrescentar cursores decorativos ou animação sem função.
- Testar sucesso, entrada inválida, permissões, concorrência, timeout, recuperação e regressões. Não desabilitar verificações para aprovar.
- Para mudanças não triviais, solicitar revisão independente quando disponível; um escritor por arquivo.

## Limites de segurança e entrega

- Nunca colocar segredos em Git, chat, screenshots ou logs. Configurações privadas ficam em variáveis protegidas.
- Nenhum teste financeiro real, ataque em produção, publicação, push, serviço pago ou nova política jurídica sem autorização específica.
- Auditorias ativas somente locais ou em homologação isolada com dados sintéticos.
- Não declarar sandbox, licenciamento, compatibilidade física, ASVS ou performance de campo sem execução e evidências.
- Registrar PASS, FAIL, BLOCKED, NOT TESTED ou NOT APPLICABLE nos relatórios em `docs/`.
- Consultar `docs/PROJECT_CONTEXT.md`, `docs/RULES_COMPLIANCE.md`, `docs/PENDING_MATRIX.md` e `docs/DEPLOYMENT.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
