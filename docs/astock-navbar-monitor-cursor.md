# Correção do ASTOCK: navbar, monitor e cursor

12/11/2026. Alteração incremental, após leitura integral do `AGENTS.md` e do `AXIS_STANDARDS_PLAYBOOK.md` em `C:\Users\R\Desktop\Regras`. Não houve mudança de conteúdo dos produtos, dados jurídicos, configuração de publicação ou dependências.

## Causas verificadas

1. **Navbar diferente:** `SiteContentShell` renderizava seu cabeçalho simplificado também no ASTOCK. A página institucional usa `DynamicNavigation`, disponível por meio do wrapper `Navbar`. Não era um defeito do efeito Liquid Glass: o componente original não estava sendo reutilizado nessa rota.
2. **Cursor ausente:** `src/index.css` aplicava `cursor: none !important` a `html`, `body`, todos os descendentes e controles em dispositivos com mouse. A variante de produto não montava `MagneticCursor`. Assim, o cursor nativo era escondido e não existia substituto. A hipótese foi confirmada no CSS e no ramo de renderização; WebGL não participa dessa causa.
3. **Aparência de galeria:** o equipamento consistia numa borda de 4 px. O `figcaption` tinha a mesma largura, margem zero e borda inferior anexada à tela. Isso fazia título, contador e setas parecerem parte da carcaça. Faltava também espessura lateral e acabamento da borda inferior.
4. **Área exagerada no notebook:** o limite anterior de 1100 px e a largura de 82% podiam deixar a parte inferior do equipamento abaixo da primeira viewport. A correção mantém largura ampla no celular, mas usa 69% com máximo de 1000 px no desktop, reduzindo também o espaço superior e o título nesse breakpoint.

O anexo recebido nesta tarefa continha somente o texto. Os dois prints mencionados não estavam nos arquivos acessíveis; a referência efetivamente usada para a navbar foi seu componente original, seus tokens, sua aparência em execução na página inicial e as capturas existentes do projeto. Não se declara comparação visual com prints não recebidos.

## Correções

### Navbar original

- O ASTOCK agora usa `Navbar`, que reutiliza exatamente `DynamicNavigation`, os itens originais e `/logo-axis.png`. Não foi criada uma segunda navbar.
- Logo, nome AXIS, links Início/Sobre/Portfólio/Serviços/Contato, PT/EN, alternância de tema e menu móvel são os mesmos componentes.
- A nova prop opcional `homePath` só acrescenta `/` aos destinos no ASTOCK: `/#inicio`, `/#sobre`, `/#portfolio`, `/#servicos`, `/#contato`. A página inicial mantém seus destinos `#...` e comportamentos anteriores.
- A navbar fica fora do escopo dos tokens de produto. Fundo translúcido, blur, borda, iluminação, sombra e formato arredondado vêm dos estilos originais `axis-nav-glass`, sem cópia desses estilos.
- O conteúdo reserva espaço superior de 104 px. A navegação interna do ASTOCK respeita esse espaço ao fixar-se durante a rolagem; as âncoras têm margem adicional.
- Uma container query exclusiva da rota reutiliza o menu móvel quando a barra não comporta os links, inclusive em zoom. Controles móveis têm alvos de pelo menos 44 px.

### Cursor nativo

- `html` e `body` são excluídos da regra de ocultação quando contêm `.astock-route`, além da exclusão do wrapper e seus descendentes. A exclusão dos ancestrais evita depender apenas de `cursor: auto` nos elementos internos. Não depende de um efeito JavaScript para identificar a rota.
- Regras **locais e sem `!important`** mantêm `pointer` em links/botões, `text` em texto e campos e `not-allowed` em controles desabilitados. Imagens, fundo, canvas e vídeo mantêm o cursor nativo automático; os controles nativos do player preservam seus próprios comportamentos.
- Não se monta o cursor personalizado nessa rota. Nenhum overlay de cursor foi adicionado. O cursor não depende de inicialização JavaScript, da animação do monitor ou da disponibilidade de WebGL.
- O comportamento de cursor personalizado nas outras páginas foi preservado. O teste de regressão verifica a instância do cursor na página inicial e sua regra anterior de ocultação do nativo.

### Monitor físico e controles

- Carcaça metálica escura com borda fina, pequeno arredondamento, espessura lateral de poucos pixels, borda inferior discreta e sombra compatível com o ambiente. Nenhum suporte ou pedestal foi adicionado.
- A captura/vídeo fica na área útil interna; `object-fit: contain` mantém a proporção e não corta a interface. O viewport interno continua 4:3 no celular/tablet e 16:10 no desktop, com barras quando necessárias.
- Título da captura, contador e setas ficam fora da carcaça, separados por 28 px, numa barra independente e de largura limitada ao conteúdo. A instrução redundante da galeria principal foi removida; as funcionalidades continuam com sua orientação contextual.
- Os fundos aprovados de dia/noite não foram alterados.
- Movimento opcional limitado a 0,7° e 1,1° por eixo, somente em mouse e sem movimento reduzido. A rotação é zerada ao passar sobre controles, ao sair da área e ao pausar. Durante o vídeo, o equipamento permanece frontal. Não há renderização WebGL.

## Arquivos alterados nesta correção

- `src/components/layout/Navbar.jsx`
- `src/lightswind/dynamic-navigation.jsx`
- `src/components/layout/SiteContentShell.jsx`
- `src/components/content/AstockDemoMonitor.tsx`
- `src/components/SoftwareScreenshotGallery.tsx`
- `src/index.css`
- `src/product-showcase.css`
- `tests/public-site/astock.spec.ts`
- `tests/public-site/product-visual.spec.ts`

Criados: `tests/public-site/astock-corrections.spec.ts`, `tests/public-site/product-controls.ts` e este relatório. Alterações anteriores na árvore de trabalho não foram revertidas ou atribuídas a esta solicitação.

## Testes executados

| Verificação | Resultado |
| --- | --- |
| Build de produção Next.js, incluindo TypeScript | Aprovado após as correções e após o ajuste final de tamanho |
| `npm.cmd run typecheck` | Aprovado |
| Lint dos componentes de navbar/monitor/galeria e testes ajustados | Sem erros; permanece o aviso anterior de `<img>` no logo original |
| Lint geral | Quatro erros e cinco avisos preexistentes; não foram ocultados ou desativados |
| Chrome: suíte pública completa | 40/40 aprovados |
| Chrome: verificação após ajuste final de largura/título | 10/10 aprovados, cobrindo cursor, seis larguras, paisagem/zoom/fonte ampliada, vídeo e ausência de WebGL |
| Edge: fluxos selecionados | 6/6 aprovados, cobrindo navbar, cursor, menu móvel, movimento, zoom e vídeo |
| Larguras 320, 390, 768, 1024, 1366 e 1920, ambos os temas | Sem overflow horizontal; título abaixo da navbar; barra de capturas pelo menos 20 px abaixo do equipamento |
| Larguras adicionais 360, 430 e 2560 | Aprovadas na matriz de regressão do ASTOCK |
| Paisagem 844 × 390; zoom CSS 200%; fonte raiz 200% em 320 px | Aprovados |
| Glass original × ASTOCK | Comparação em execução de fundo, cor de fundo, blur, borda, raio, sombra e cor de texto, iguais em dark/light |
| Menu móvel | Abertura, cinco destinos, tema, PT/EN e navegação no primeiro toque aprovados |
| Modal e teclado | Setas, ciclo de foco, Escape e retorno ao botão de origem aprovados |
| Mídia | Proporções, recuperação de falha, reprodução/pausa/volume/fullscreen e ausência de upload aprovados |
| `git diff --check` | Aprovado |
| `http://127.0.0.1:3000/astock` | HTTP 200 |

**Cursor não foi validado apenas por screenshot.** Os testes usam `hover` e `page.mouse.move`, identificam o elemento atingido com `document.elementFromPoint`, verificam que não há overlay interceptando o alvo e consultam seu cursor computado. Confirmados: `auto` no fundo, imagem, canvas e imagem do modal; `pointer` no logo, botões da galeria e botão de fechar; `text` no título e no campo de teste. O vídeo local também é efetivamente apontado e mantém `auto`. Canvas e textarea adicionados pelo teste são transitórios e não fazem parte do produto.

O lint geral continua apontando: estado síncrono em efeito em `PortfolioImageCarousel.jsx` e `site-preferences.jsx`, atualização de ref no render em `Hero.jsx` e o link HTML de retorno já existente no ramo institucional de `SiteContentShell.jsx`. Esse ramo não foi alterado funcionalmente para resolver um diagnóstico fora do escopo.

## Capturas reais do resultado

Na raiz do workspace:

- `artifacts/axis-astock-corrections-20261112/astock-1920-dark.png`
- `artifacts/axis-astock-corrections-20261112/astock-1920-light.png`
- `artifacts/axis-astock-corrections-20261112/astock-390-dark.png`
- `artifacts/axis-astock-corrections-20261112/astock-390-light.png`

Desktop e mobile foram inspecionados visualmente no navegador/capturas. As capturas não são usadas como evidência isolada do cursor.

Limites: testes em Chrome/Edge desktop com emulação de viewport/touch, sem aparelhos físicos Android/iOS, Safari, Firefox ou leitores de tela neste ciclo. Zoom foi emulado por CSS e ampliação da fonte, sem validar o controle de zoom de todos os navegadores. Não se declara compatibilidade universal nem certificação de acessibilidade. O vídeo oficial e o instalador seguem pendentes; a distribuição permanece em preparação.

## Correção adicional na prévia de desenvolvimento

Após o responsável informar que o cursor continuava invisível, o problema foi reproduzido diretamente em `http://127.0.0.1:3000/astock`. A folha CSS efetivamente entregue por essa instância ainda continha o seletor antigo `html, body, body *, button, a, input, textarea, select, canvas, iframe { cursor: none !important; }`, embora o arquivo fonte já estivesse diferente. O CSSOM e o cursor computado confirmaram `none` no wrapper e nos alvos, sem cursor personalizado montado. As verificações de produção anteriores não cobriam o CSS obsoleto dessa instância de desenvolvimento.

A prévia foi reiniciada; a regra fonte foi reforçada para excluir também `html` e `body` quando o ASTOCK está presente. No mesmo endereço da prévia, `html`, `body`, wrapper e fundo passaram de `none` a `auto`. O teste de regressão agora exige também os valores dos ancestrais. Dois testes foram executados no Chrome **contra a porta 3000**, verificando navbar, preservação da página inicial e movimento do ponteiro sobre os alvos, com aprovação. Lint do teste e `git diff --check` passaram. A instância de desenvolvimento permaneceu ativa após a correção.
