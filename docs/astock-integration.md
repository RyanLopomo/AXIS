# Integração ASTOCK ao site Axis

Implementação local em 12/11/2026. Sem publicação externa ou alterações nos aplicativos.

Atualização visual posterior: consultar `docs/astock-visual-approved.md` para o escritório aprovado, demonstração, novo portfólio e validações atuais.

## Conteúdo e arquitetura

- Next.js App Router: `/astock` reutiliza `SiteContentShell`, preferências PT-BR/EN, dark/light, rodapé e contatos institucionais.
- Portfólio existente preservado: um card ASTOCK, destino `/astock`, imagem real e `viewTransitionName: astock-cover`. A duração e o modo de movimento reduzido seguem a solução já existente do CLIPES. Navegação nativa é mantida em navegadores sem View Transitions.
- Galeria compartilhada: miniaturas, anterior/próxima, setas de teclado, swipe horizontal, lightbox nativo modal, ciclo de Tab/Shift+Tab, Escape, retorno de foco e bloqueio/restauração da rolagem. Não há reprodução automática.
- Funcionalidades apresentadas: produtos/variantes/SKUs/códigos, busca e filtros, recebimentos e fornecedores, importação de XML de compra, lotes/validade, inventário e histórico de movimentações. Sem métricas de produtividade, emissão fiscal ou promessas de funcionalidades futuras.
- SEO da nova rota usa `pageMetadata`, canonical e Open Graph conforme `NEXT_PUBLIC_SITE_URL`/domínio institucional já configurado.

## Arquivos criados

- `app/astock/page.jsx`
- `src/components/content/AstockPage.jsx`
- `src/components/SoftwareScreenshotGallery.tsx`
- `src/data/astockPageCopy.ts`
- `src/data/softwareScreenshots.ts`
- `src/data/softwareReleases.ts`
- Referências a sete WebP fornecidos em `public/Astock/web/` (sem modificar os originais)
- `tests/public-site/astock.spec.ts`
- Este documento.

Arquivos modificados: `src/data/portfolio.js`, `src/sections/Portfolio.jsx`, `src/index.css`, `src/components/content/AxisClipesPage.jsx`, `package.json` e `package-lock.json`. ESLint e sua configuração Next foram adicionados somente ao desenvolvimento, pois a configuração já existia sem suas dependências. Scripts `lint` e `typecheck` adicionados.

## Origem dos screenshots

Pasta confirmada pelo responsável: `public/Astock`. O catálogo `public/Astock/reports/SCREENSHOT_CATALOG.md`, de 09/11/2026, documenta capturas reais do Tauri debug, IPC e SQLite em perfil isolado. São dados demonstrativos; os números das telas não representam métricas de clientes. O aviso de homologação foi mantido. Nenhum aplicativo ou banco foi executado para esta integração.

| Arquivo usado diretamente em `public/Astock/web/` | Uso |
| --- | --- |
| `01-dashboard.webp` | Hero, capa e Open Graph |
| `03-produtos.webp` | Galeria e etapa de cadastro |
| `18-conferencia-mercadorias.webp` | Galeria e etapa de recebimento |
| `25-importacao-xml.webp` | Galeria |
| `27-lotes-validades.webp` | Galeria |
| `41-inventario-contagem.webp` | Galeria e etapa de conferência |
| `31-movimentacoes.webp` | Galeria e seleção de histórico de movimentações |

Os WebP já otimizados, 1200 × 900, são usados diretamente, sem recortes adicionais, deformação ou substituição da interface. Os sete arquivos totalizam 237.036 bytes. `next/image` fornece variantes responsivas. Apenas a imagem inicial do hero tem prioridade; as demais usam lazy loading. As seis cópias intermediárias criadas em `public/software/astock` foram removidas depois de confirmar por SHA-256 que são idênticas aos arquivos fornecidos. Nenhum dos 58 originais PNG ou WebP do pacote foi removido ou modificado.

**CLIPES pendente por falta de material:** o responsável confirmou que os screenshots estão apenas em `public/Astock`. O catálogo e os 58 nomes identificam exclusivamente o ASTOCK, sem capturas do CLIPES. `softwareScreenshots.axisclipes` permanece vazio; a página preserva a apresentação e a troca dark/bright anteriores. A galeria compartilhada está conectada e será ativada quando esse array receber capturas reais. Não declarar as apresentações em `public/Dark` e `public/Bright` como capturas reais nem usar imagens de estoque para representar o CLIPES.

Para concluir o CLIPES: copiar os screenshots reais otimizados para `public/software/axisclipes/`, preencher dimensões/títulos/alt PT-BR e EN em `softwareScreenshots.axisclipes`, atualizar a imagem e `imagesByTheme` do card em `portfolio.js` para usar essas capturas, atualizar o Open Graph em `app/axisclipes/page.jsx` e adaptar o teste legado que espera `/Bright`. Preservar `axis-clipes-cover` e os demais conteúdos/links. Se houver capturas autênticas de ambos os temas, associá-las por tema sem recolorir as imagens.

## Download e atualização futura

`src/data/softwareReleases.ts` é a fonte única. Estado atual: `{ status: "preparing" }`. Ação desabilitada: “Download em preparação”. Versão, plataforma da distribuição, tamanho e data não são preenchidos com dados de uma candidata técnica.

O pacote antigo contém um executável UX, sem instalador público confirmado. A fonte atual em `C:\Users\R\Documents\PDV\README.md` identifica 1.4.0-rc.4 como candidata e declara distribuição bloqueada. Um executável local/ZIP candidato não foi publicado nem vinculado.

Para liberar uma versão:

1. Confirmar com o responsável o artefato oficial, destino de hospedagem e aprovação da distribuição. Verificar o arquivo e compatibilidade em ambiente de homologação.
2. Preencher versão, sistema compatível, tamanho real, data, requisitos e instruções oficiais em `astockRelease`. Os textos de requisitos/instruções aceitam PT-BR e EN.
3. Preencher `downloadUrl` com a URL HTTPS real e verificada; confirmar resposta HTTP e arquivo correto. Informar SHA-256 calculado do artefato final, se fornecido, e histórico, quando disponível.
4. Alterar `status` para `published`. A função `officialDownloadUrl` só habilita o link com publicação explícita, versão, plataforma e URL HTTPS válida sem credenciais. Ela não substitui a verificação humana da origem do arquivo.
5. Executar verificações e publicar pelo fluxo habitual do projeto. Sem versão confirmada, manter `preparing`.

## Documentos legais

As rotas `/termos` e `/privacidade` têm escopo institucional e não estabelecem condições de distribuição, licença ou tratamento de dados internos do ASTOCK. A página identifica esse escopo. Complementação específica do ASTOCK e revisão pelo responsável jurídico permanecem necessárias antes da distribuição. Nenhuma declaração sobre criptografia, coleta ou armazenamento do aplicativo foi promovida a política pública; dados fiscais e documentos existentes não foram alterados.

## Verificações

| Verificação executada | Resultado |
| --- | --- |
| `npm.cmd run build` | Aprovado; `/astock` gerada junto às rotas existentes |
| `npm.cmd run typecheck` | Aprovado |
| ESLint nos arquivos criados/modificados de implementação e teste | Aprovado, sem avisos |
| Lint geral em `app src tests` | Quatro erros e cinco avisos preexistentes após remover um import sem uso na página CLIPES |
| `PLAYWRIGHT_CHANNEL=chrome npm.cmd run test:public` | 19/19 aprovados: nove testes anteriores e dez novos |
| Viewports ASTOCK, dark/light e inglês | 320, 390, 768, 1366, 1920 e 2560 px, sem overflow horizontal |
| Galeria | Miniaturas, setas, swipe, ampliação, foco inicial, ciclo de Tab, Escape e retorno de foco aprovados |
| Download, SEO e navegação | Estado desabilitado, validação da URL de release, canonical/OG, imagens e links locais aprovados |
| Regressão | Rotas públicas, headers, contato/WhatsApp, idioma/tema e localStorage bloqueado aprovados |
| `git diff --check` | Aprovado |

Capturas de QA dark/light em 390 e 1920 px foram salvas em `test-results/` (diretório ignorado); desktop dark e mobile light inspecionados visualmente. Testes de gestos são eventos touch no Chrome automatizado, sem validação física em dispositivos. Testes de contraste/NVDA/JAWS não foram realizados. Não há certificação WCAG ou benchmark de desempenho.

Após a confirmação da pasta `public/Astock`, o build (incluindo TypeScript), o lint dos três arquivos de código/teste ajustados e os dez testes do ASTOCK foram executados novamente com as URLs definitivas. Os nove testes de regressão anteriores já haviam sido aprovados na rodada completa; nenhuma lógica do CLIPES ou de outras rotas foi alterada nesta troca de caminhos.

O lint geral identificou quatro erros preexistentes: `react-hooks/set-state-in-effect` em `PortfolioImageCarousel.jsx` e `site-preferences.jsx`, `@next/next/no-html-link-for-pages` em `SiteContentShell.jsx` e `react-hooks/refs` em `Hero.jsx`. Esses componentes não foram reescritos. O lint dos arquivos criados/modificados na implementação passa.

`npm audit --omit=dev` também reportou cinco dependências de produção com alertas (quatro high e uma critical, incluindo a versão existente do Next.js). Não foram aplicadas atualizações de runtime fora do escopo desta integração; a aplicabilidade e correção exigem avaliação separada. O diagnóstico não comprova exploração do site.
