# Relatório de performance

Medição inicial real: Lighthouse mobile local, Chrome instalado, build de produção e perfil padrão da ferramenta. Performance 60; Accessibility 100; Best Practices 100; SEO 100. LCP laboratorial 6.578 ms, CLS 0,0000428 e TBT 562 ms. TBT não é INP.

Medições intermediárias identificaram regressão e permaneceram registradas, sem serem tratadas como aprovação. Uma execução concorrente com outros testes foi descartada como comparação válida. Uma medição isolada também falhou, motivando correção da abertura e da rolagem automática.

Foram hospedadas localmente quatro famílias de fontes e suas licenças OFL, eliminando a conexão bloqueante ao Google Fonts. A marca passa a aparecer no primeiro render com dimensão explícita e prioridade. A página inicial deixa a rolagem sob controle do visitante. O cursor legado permanece por compatibilidade; o painel usa cursor nativo. Variantes WebP preservam os originais e reduzem o peso das imagens, e GSAP só é carregado quando a seção correspondente entra na tela. O painel é uma rota separada, sem carregar seus componentes no bundle público.

As medidas finais por rota e a comparação com a linha de base estão em `evidence/summary.json`. Resultados abaixo da meta devem permanecer FAIL, mesmo com build e testes funcionais aprovados.

Metas solicitadas: LCP ≤2,5s, CLS ≤0,1, INP de campo ≤200ms, Lighthouse Performance ≥90 e demais categorias ≥95. Não há dados de campo coletados nesta execução; INP real e p75 permanecem NOT TESTED. Não se declara compatibilidade, estabilidade ou performance de produção a partir de loopback local.

Dados de banco, latência e TTFB locais não equivalem a rede móvel real nem a cold start da Vercel. A adoção de SSR dinâmico permite publicação sem deploy e nonce por requisição, com custo de processamento a medir no Preview. Não foi enfraquecida a autorização nem o controle financeiro para melhorar pontuação.

<!-- purchase-follow-up:start -->
## Repetição diagnóstica da compra

A primeira amostra serial da página de compra sem autorização ficou em 88 (FAIL da meta ≥90), com TBT 489 ms. A maior tarefa foi atribuída ao chunk de runtime React/Next, com 422 ms. Não foi demonstrada uma causa definitiva para a variação e nenhum código de produção foi alterado entre essas medições.

| Repetição serial | Performance | LCP ms | TBT ms |
|---|---:|---:|---:|
| 2 | 91 | 616 | 373 |
| 3 | 94 | 758 | 275 |
| 4 | 95 | 731 | 260 |

Mediana das três repetições válidas: 94. Uma primeira repetição diagnóstica, nota 98, coincidiu com lint/typecheck e foi excluída da série serial independentemente da nota favorável. Seu relatório bruto foi preservado. O FAIL inicial permanece na tabela e na pendência P24; as repetições não representam correção nem garantia de estabilidade. Revalidar em Preview e investigar variação com dados e tráfego representativos antes de aceitar produção.

As metas solicitadas se aplicam às páginas públicas. O login administrativo teve LCP 2534 ms, acima do mesmo limiar usado como comparação, e foi registrado como NOT APPLICABLE à meta pública. O valor bruto permanece visível; não houve alteração de limite nem declaração de INP real.
<!-- purchase-follow-up:end -->

<!-- final-results:start -->
## Medição final serial

| Rota | Perf. | A11y | Boas práticas | SEO | LCP ms | CLS | TBT ms | Meta pública |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| / | 99 | 100 | 100 | 100 | 1395 | 0.0000 | 132 | PASS |
| /astock | 90 | 100 | 100 | 100 | 1248 | 0.0000 | 412 | PASS |
| /axisclipes | 95 | 100 | 100 | 100 | 1127 | 0.0000 | 246 | PASS |
| /termos | 91 | 100 | 100 | 100 | 1000 | 0.0000 | 371 | PASS |
| /privacidade | 97 | 100 | 100 | 100 | 985 | 0.0181 | 189 | PASS |
| /admin | 93 | 100 | 96 | 60 (noindex) | 2534 | 0.0000 | 222 | NOT APPLICABLE — comparação: LCP >2500ms |
| /recuperar | 95 | 100 | 100 | 60 (noindex) | 751 | 0.0006 | 258 | PASS |
| /produtos/astock | 97 | 100 | 100 | 100 | 2066 | 0.0000 | 178 | PASS |
| /produtos/axisclipes | 95 | 100 | 100 | 100 | 2396 | 0.0000 | 197 | PASS |
| /produtos/crison-im-veis | 92 | 100 | 100 | 100 | 2071 | 0.0265 | 332 | PASS |
| /produtos/pizza-fire | 93 | 100 | 100 | 100 | 2001 | 0.0177 | 284 | PASS |
| /compra/00000000-0000-4000-a000-000000000000 | 88 | 100 | 96 | 60 (noindex) | 838 | 0.0152 | 489 | FAIL — comparação: Performance <90 |

Home: Performance 60 → 99; LCP 6578 → 1395 ms; TBT 562 → 132 ms. Dados laboratoriais locais, uma amostra final por rota. SEO em páginas deliberadamente `noindex` é NOT APPLICABLE à meta de indexação; a nota bruta foi preservada. A medição da compra mostra estado sem autorização, sem simular venda aprovada.

Dashboard autenticado sintético, Lighthouse: Performance 95, A11y 100, Boas práticas 100, SEO 60 (noindex); LCP 2485 ms, CLS 0, TBT 187 ms.

As oito áreas administrativas foram abertas com sessão sintética, API real e espera do carregamento. Uma amostra por área, sem throttling artificial:

| Área | Até conteúdo pronto (ms) | HTTP |
|---|---:|---:|
| dashboard | 434 | 200 |
| products | 89 | 200 |
| media | 71 | 200 |
| content | 151 | 200 |
| contacts | 800 | 200 |
| payments | 57 | 200 |
| orders | 68 | 200 |
| audit | 87 | 200 |

Reprodução: `node --import tsx scripts/performance.ts` (3417) e `node --env-file=.env.local --import tsx scripts/profile-admin.ts` (3418, schema E2E previamente preparado). Não executar Lighthouse junto às outras baterias. O profiler revoga a sessão temporária e remove o arquivo temporário de headers ao terminar.
<!-- final-results:end -->
