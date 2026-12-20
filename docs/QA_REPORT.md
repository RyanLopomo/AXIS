# Relatório de QA

As contagens reproduzíveis estão em `evidence/summary.json`. A versão atual de autenticação está na seção "Autenticação somente por senha"; as rodadas anteriores são registros históricos. Logs completos locais ficam em `../.cache/axis-commerce-recovery-20261204/`, sem segredos reais de terceiros.

## Linha de base

- Build: PASS.
- TypeScript: PASS.
- Lint: FAIL, quatro erros e cinco avisos preexistentes.
- Regressão pública: 48 casos, 47 aprovados e uma falha de reprodução de vídeo sintético. Execução posterior dos mesmos 48 casos passou; não foi atribuída uma causa específica sem evidência.
- Dependências: 14 nós vulneráveis reportados pelo npm.

## Bateria adicionada

`tests/commerce/core.test.ts` exercita banco PostgreSQL real em schema temporário: migrations repetíveis, migração de portfólio, criptografia/MFA/sessões, rate limiting concorrente, CSRF, publicações, versões, uploads inválidos, centavos, estados financeiros, eventos repetidos, múltiplas tentativas MP, disputas, reservas/reembolsos, isolamento de compras, recuperação, falhas e restauração de backup.

Os testes financeiros de regras usam adapters sintéticos e nunca movimentam dinheiro. O teste de restauração executa pg_dump e restaura em outro schema isolado, comparando dados. Não é um mock de persistência.

`tests/commerce-browser` valida login real, CRUD/publicação, texto potencialmente malicioso, CMS refletido no público, expiração durante edição, preservação de formulário, logout, temas, estados vazios, erros 429/500, rede offline, upload perigoso, CSRF e feedback de carregamento. axe-core examina telas nos temas testados; aprovação automática não certifica acessibilidade completa.

`tests/compatibility` distingue navegador instalado, engine e emulação. Cada cenário percorre sete rotas, verifica uma das oito larguras e navegação por teclado. A matriz detalhada fica em `COMPATIBILITY_MATRIX.md`.

## Reprodução local

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test:commerce
npm.cmd run build
node --env-file=.env.local --import tsx scripts/e2e-setup.ts
node --env-file=.env.local --import tsx scripts/e2e-server.ts
```

Em outro terminal, execute `npm.cmd run test:admin`. O setup deve preceder a inicialização do servidor para usar o mesmo schema. Use `.cache/playwright` do workspace ao rodar Firefox/WebKit com o caminho configurado. Para os testes públicos originais, inicie o site em 3417 e use `PLAYWRIGHT_CHANNEL=chrome`.

## Limites

Sandbox de Stripe/Mercado Pago, bucket e link expirado reais, e-mail real, licenciamento e Preview/deploy persistente não foram substituídos por mocks nem declarados operacionais. Os 24 itens catalogados em `PENDING_MATRIX.md` distinguem bloqueios, cobertura não executada e a meta de performance que falhou em uma amostra. Nenhuma publicação de produção foi aprovada.

Screenshots são capturas reais da interface implementada, com dados sintéticos identificados e banco isolado. Não mostram vendas, clientes ou receita reais inventados.

<!-- final-results:start -->
## Resultados finais — 4 de dezembro de 2026

| Bateria final | Executados | PASS | FAIL | Não executados na bateria |
|---|---:|---:|---:|---:|
| Backend e integração PostgreSQL | 65 | 65 | 0 | 0 |
| Regressão pública | 48 | 48 | 0 | 0 |
| Administração e caos | 12 | 12 | 0 | 0 |
| Compatibilidade | 48 | 48 | 0 | 0 |
| Toque emulado | 2 | 2 | 0 | 0 |
| **Total** | **175** | **175** | **0** | **0** |

Build e TypeScript: PASS. Lint: zero erros, um aviso legado em `src/lightswind/scroll-carousel.jsx`, componente fora das rotas atuais. Dependências: zero vulnerabilidades reportadas pelo npm. Os 24 itens de validação externa/adicional da matriz não estão incluídos como testes aprovados ou ignorados desta bateria. Estados: 13 BLOCKED, 10 NOT TESTED, 1 FAIL.

O ensaio adicional de persistência comparou dados de 12 tabelas após reinício real do PostgreSQL: PASS, com reconexão da aplicação. A carga limitada fez 24 consultas autenticadas, concorrência 4, 24 sucessos e p95 66.4 ms, sobre dashboard sintético sem vendas. Não demonstra capacidade de produção.

Foram corrigidas falhas nos próprios testes sem reduzir os controles: o teste de replay agora reutiliza exatamente o mesmo código TOTP, inclusive quando o relógio cruza um intervalo; o teste de logo verifica o arquivo otimizado e a disponibilidade do original; a asserção do cursor legado foi preservada. Um setup E2E falhou durante execução concorrente e foi repetido isoladamente com sucesso; nenhuma causa específica foi afirmada sem diagnóstico suficiente. As contagens acima refletem as rodadas completas finais.
<!-- final-results:end -->

## Correção posterior do cursor administrativo

Foi reproduzido `cursor: none` no login, sem nenhum cursor personalizado montado. A regra global em `src/index.css` agora só oculta o ponteiro nativo quando `.axis-custom-cursor` existe na página, preservando a exceção nativa do Astock.

Build: PASS. Verificação pontual adicional à bateria acima: PASS em Chrome e Edge, incluindo fundo e título com cursor normal, campos com cursor de texto e botão com ponteiro. Também foram conferidos o cursor personalizado da home, o retorno ao login por navegação cliente e o cursor nativo do Astock. Evidência local: `../.cache/axis-commerce-recovery-20261204/cursor-fix-check.json`.

## Cadastro administrativo — 5 de dezembro de 2026

Banco local, quatro migrations e chave de segurança foram conferidos: PASS, sem administrador criado no banco principal. A mensagem genérica do CLI foi substituída por mensagens seguras por etapa. A política de senha permanece igual; o terminal explica a recusa e limita a três tentativas. stdin e stdout precisam ser interativos, impedindo que o provisionamento MFA vá para um arquivo redirecionado.

Verificações reais em TTY: senha curta, padrão comum e senha acima de 128 caracteres recusados com motivo; limite de três tentativas respeitado; entrada oculta sem eco. Bootstrap completo em schema PostgreSQL isolado, confirmação TOTP, verificação do hash, login com MFA, sessão autorizada, histórico de senha e auditoria: PASS. O schema sintético foi removido ao final. O banco principal continuou com zero administradores, sem alterações em credenciais do proprietário.

Nova execução de backend: 65/65 PASS, zero falhas, cancelados ou ignorados. ESLint do CLI e TypeScript: PASS. A revisão independente não encontrou outro achado pendente no código alterado. Evidências locais: `commerce-tests-admin-cli-20261205.txt` e `admin-cli-verification-20261205.json`, no diretório de recuperação. Essa rodada adicional não substitui nem é somada automaticamente à bateria histórica de 175 casos acima.

## Autenticação somente por senha — 5 de dezembro de 2026

Por instrução posterior do proprietário, códigos de autenticador foram retirados de cadastro, login, reautenticação e recuperação administrativa. Os testes exclusivos de TOTP foram removidos junto com a funcionalidade; as regras de senha, autorização e integridade permaneceram. A cobertura de senha e concorrência foi ampliada.

| Bateria desta alteração | PASS | FAIL | Ignorados |
|---|---:|---:|---:|
| Backend e PostgreSQL isolado | 72 | 0 | 0 |
| Painel e falhas controladas no Chrome | 12 | 0 | 0 |
| Compatibilidade a 390px, seis projetos | 6 | 0 | 0 |
| Total desta rodada | 90 | 0 | 0 |

Build e TypeScript: PASS. ESLint: zero erros e um aviso legado. npm audit: zero vulnerabilidades reportadas. O teste de migration demonstra que hashes e pedidos permanecem íntegros, chaves antigas ficam nulas e sessões anteriores são revogadas. Foram exercitados login incorreto/desconhecido/inativo, limite real de tentativas, reautenticação, revogação durante verificação da senha, recuperação concorrente com login e reautenticação, e tratamento de hashes legados.

Em TTY real e schema isolado, criação com confirmação divergente seguida de confirmação correta, recuperação de senha, histórico, login, reautenticação e revogação das sessões antigas: PASS. Nenhum prompt de autenticador foi emitido. O schema foi removido após os testes; o banco principal não recebeu uma conta sintética. A criação da conta do proprietário ainda depende de informar e confirmar uma senha privada no terminal.

As 48 regressões públicas e a matriz completa de 48 casos anteriores permanecem históricas e não foram recontadas como execução desta alteração. Os seis casos atuais percorrem sete rotas e foco por teclado a 390px, distinguindo browsers instalados e emulação. Capturas atuais do painel foram regeneradas. Evidências locais: `tests-password-auth.txt`, `admin-password-auth.txt`, `compatibility-password-auth.txt`, `build-password-auth.txt` e `password-cli-verification.json`.

## Microinterações e movimento da home — 13/12/2026

Escopo: camada de movimento (`src/motion.css`, `src/components/redesign/*`), contato, vitrine, menu móvel e galeria. Ambiente: build de produção local (`next start`, porta 3417) e dev para inspeção.

| Verificação | Resultado | Evidência |
|---|---|---|
| Lint (eslint) e typecheck (tsc) | PASS | sem erros nos arquivos alterados |
| `npm run build` | PASS | compilou sem erros |
| Playwright público (launch + product-visual, 17 testes, movimento reduzido) | PASS | 17 passed |
| Hidratação da home (sonda de remontagem) | PASS | nenhuma remontagem registrada |
| Formulário: envio vazio mostra 3 erros, foca o primeiro campo e balança os campos | PASS | inspeção no navegador |
| Formulário válido: abre WhatsApp uma vez, confete e mensagem de status | PASS | inspeção no navegador |
| Texto apagado desliza com sombra (`beforeinput`) | PASS | evento real de digitação; teclas simuladas por CDP não disparam `beforeinput` |
| Vitrine: cartões empilhados se espalham ao rolar; snap por projeto | PASS | capturas no navegador |
| Clique no cartão: expansão até tela cheia e troca de rota | PASS | overlay em 27 ms após o clique; rota `/astock` carregada |
| Galeria: fundo escurece levemente e abre a partir do botão | PASS | `--rd-origin` no centro do botão |
| Menu móvel nasce do botão, fundo escurece, fecha ao tocar fora | PASS | 375 px, sem rolagem horizontal |
| Final elástico (roda do mouse no fim da página) | PASS | deslocamento −48 px e retorno com mola |
| Resposta a interações (Event Timing, troca de tema) | PASS | 64–72 ms (meta < 400 ms) |
| LCP de laboratório local | PASS | 784 ms (local, não é dado de campo) |
| Final elástico por toque (celular) | NOT APPLICABLE | navegadores móveis já têm overscroll nativo |
| Números em rolagem | NOT TESTED | não implementado: falta número real confirmado pelo proprietário |
| Gatilhos de escassez/urgência (FOMO) | NOT APPLICABLE | não implementados sem dado real (regra: sem disponibilidade/contadores fictícios) |
| Desempenho de campo (CrUX/RUM) | NOT TESTED | sem dados reais de usuários |

## Direção editorial da home — 14/12/2026

| Verificação | Resultado |
|---|---|
| Fonte Instrument Serif (OFL, licença em `public/fonts/instrument-serif-OFL.txt`) servida localmente | PASS |
| Manchetes em serifa, texto em Inter, só dentro de `.ed-home` (rotas /astock, /axisclipes, /termos, /privacidade intactas) | PASS |
| Depoimentos ocultos enquanto não houver depoimento real (decisão do proprietário) | PASS |
| Sem estouro horizontal a 390px; sem erro de página em 1440px e 390px | PASS |
| Lint dos arquivos alterados | PASS |
| Build de produção; sonda de hidratação `[]` | PASS |
| Suíte pública (launch + product-visual) contra build de produção: 17/17 | PASS |
| Refração Liquid Glass da navbar fora do Chromium (Safari/Firefox ficam com vidro fosco) | NOT APPLICABLE |
| Revisão visual em dispositivos físicos | NOT TESTED |

## SEO técnico — 14/12/2026

| Verificação | Resultado |
|---|---|
| `/robots.txt` libera o site e bloqueia /admin, /api/, /compra/, /recuperar; aponta o sitemap | PASS |
| `/sitemap.xml` com home, /astock, /axisclipes, /privacidade, /termos e produtos publicados (sem duplicar astock/axisclipes) | PASS |
| Canônico da home, Open Graph e Twitter com imagem 1200x630 e texto alternativo | PASS |
| Verificação do Google movida do <body> para os metadados do <head> | PASS |
| JSON-LD (ProfessionalService + WebSite) com dados já publicados no site e "<" escapado | PASS |
| Lint, build de produção e suíte pública 17/17 | PASS |
| Título e descrição publicados no painel ("AXIS" / "Experiências digitais premium…") ainda prevalecem sobre o novo padrão | BLOCKED — depende de edição no painel |
| Validação no Rich Results Test / Search Console em produção | NOT TESTED |
| Versão em inglês indexável (sem URL própria) | NOT APPLICABLE nesta etapa |
