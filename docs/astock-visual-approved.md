# Portfólio e ASTOCK: visual aprovado

Implementação local de 12/11/2026. Referência: [protótipo Axis, versão 7](https://axis-produtos-estudo.soundaisle1.chatgpt.site). Domínio, acesso, hospedagem e documentos jurídicos preservados. Nenhuma nova dependência foi instalada nesta atualização.

## Diretrizes e referência consultadas

Foram lidos integralmente `C:\Users\R\Desktop\Regras\AGENTS.md` e `C:\Users\R\Desktop\Regras\AXIS_STANDARDS_PLAYBOOK.md`. O projeto usa Next.js 16, App Router, React 19, TypeScript, Tailwind 4 e Playwright. As rotas existentes, preferências PT-BR/EN e temas foram reaproveitados.

A abertura pública do protótipo falhou na ferramenta web. O acesso disponível na conta Sites do responsável permitiu ler o HTML, CSS e scripts da versão 7 e obter seus assets. Não houve alteração de permissões, publicação ou edição desse Site de referência.

Os fundos aprovados foram copiados, sem alteração de pixels, para `public/Astock/office/`:

| Arquivo | Dimensões | Bytes | SHA-256 |
| --- | --- | --- | --- |
| `office-photo-day.webp` | 1672 × 941 | 149272 | `ef2ee9e813a6fb2e5bab1e94233b1cde1fbe0c21f421399b1202676544d00500` |
| `office-photo-night.webp` | 1672 × 941 | 126250 | `7119522be9f6c538e4321601bf01b4083a9ee99265b5c5560a97a2283818e295` |

São ambientes fotorrealistas do protótipo aprovado, sem afirmação de que representem um escritório físico da empresa. A interface do produto continua vindo dos screenshots reais fornecidos em `public/Astock/web/`.

## Alterações

### ASTOCK

- Primeiro bloco em largura total com fundo diurno/noturno, o mesmo enquadramento por tema, título acima da tela e controles abaixo. Em celulares, o fundo tem recorte fotográfico ajustado; screenshots e vídeo usam `contain`.
- Tela ampla, moldura discreta, sem pedestal ou base. A proporção reservada é 4:3 no celular/tablet e 16:10 no desktop, com barras quando necessárias. O conteúdo nunca é esticado para coincidir com a moldura.
- Tokens centralizados de laranja, superfícies, bordas e texto em `src/product-showcase.css`. Tema claro com tokens próprios. Space Grotesk 600 nos títulos e Inter no corpo; a identidade das demais seções institucionais foi preservada.
- Seletor de seis funcionalidades reais atualiza a captura e a descrição. A seleção tem `aria-pressed`, borda e marca visível de confirmação. Sete screenshots ao todo, incluindo dashboard e movimentações.
- Galerias com teclado, touch, miniaturas, estado de carregamento, falha e nova tentativa, modal, Escape, ciclo de foco e retorno ao botão de origem. Se o otimizador falhar, a recuperação usa diretamente o WebP original com nova tentativa, sem ampliar permissões de imagens no Next.
- Navegação de seções quebra linhas em telas estreitas; é fixa por rolagem somente a partir do layout desktop. Âncoras têm margem de rolagem para os títulos não ficarem ocultos.
- Download continua desabilitado como “Download em preparação”, sem versão ou link inventados. Cadastro, recebimentos, XML, lotes, inventário e histórico mantêm o conteúdo verificado.

### Vídeo e movimento

- Não foi encontrado vídeo oficial. `src/data/astockMedia.ts` contém a configuração tipada para sua futura URL e legendas fornecidas; nenhuma demonstração fictícia é exibida.
- “Prévia com meu vídeo” abre um arquivo local por `URL.createObjectURL`. Não faz upload nem persiste a mídia no site. URLs temporárias são liberadas na troca de arquivo e ao sair da página.
- Existe apenas um elemento de vídeo, com controles nativos, `playsInline`, `preload="metadata"`, poster real e sem autoplay. Foram implementados estados de carregamento/erro e recuperação. Há acesso adicional à tela cheia, com alternativa nativa quando a API não estiver disponível.
- A tela permanece frontal durante o vídeo. A reprodução pausa ao ocultar a aba ou quando sai da área visível, sem retomada automática.
- Movimento sutil em CSS é opcional, com botão de ativar/pausar, somente para mouse com ponteiro fino e sem movimento reduzido. Não há loop contínuo de animação nem renderização WebGL. Touch, ausência/falha de WebGL e movimento reduzido usam a mesma mídia HTML estável.

### Portfólio

- Mantidos os quatro projetos e seus destinos: ASTOCK → `/astock`, CLIPES → `/axisclipes`, CrisOn → `https://crisonimoveis.vercel.app`, Pizza Fire → `https://pizza-fire.vercel.app`.
- ASTOCK aparece primeiro; categorias e ação “Ver projeto” são visíveis em todos os cards. Capturas usam `contain`, sem corte da interface.
- Celular: uma coluna com abertura direta. Tablet: duas colunas. Desktop com mouse: painéis podem expandir suavemente ao foco/ponteiro, sem esconder o texto ou exigir um primeiro clique para selecionar. A transição é desativada em movimento reduzido.
- Textos do portfólio aparecem imediatamente, sem depender de animação de entrada. Os nomes compartilhados das View Transitions foram preservados.

## Arquivos desta atualização

Criados:

- `src/components/content/AstockDemoMonitor.tsx`
- `src/data/astockMedia.ts`
- `src/product-showcase.css`
- `public/Astock/office/office-photo-day.webp`
- `public/Astock/office/office-photo-night.webp`
- `tests/public-site/product-visual.spec.ts`
- Este relatório.

Atualizados:

- `app/layout.jsx`: folha de estilos com escopo.
- `app/astock/page.jsx` e `src/components/layout/SiteContentShell.jsx`: variante visual do produto, preservando as outras rotas.
- `src/components/content/AstockPage.jsx`: escritório, demonstração, navegação e seletor funcional.
- `src/components/SoftwareScreenshotGallery.tsx`: seleção controlada, mídia opcional e recuperação de imagens.
- `src/data/softwareScreenshots.ts`: captura real de movimentações adicionada.
- `src/data/portfolio.js` e `src/sections/Portfolio.jsx`: categorias, painéis e abertura direta.
- `src/index.css`: Space Grotesk 600 adicionada à declaração de fontes.
- `tests/public-site/astock.spec.ts`: seletores e matriz de larguras ampliada.
- `docs/astock-integration.md`: referências atualizadas.

Alterações anteriores em outros arquivos, inclusive dependências, já existiam na árvore de trabalho e não são alterações desta solicitação. Não houve commit, publicação, troca de domínio ou mudança jurídica.

## Verificação executada

| Verificação | Resultado |
| --- | --- |
| Build de produção do Next, incluindo TypeScript | Aprovado |
| `npm.cmd run typecheck` | Aprovado durante a implementação |
| ESLint nos arquivos novos e na implementação/testes ajustados, exceto o shell com erro legado | Aprovado |
| `npm.cmd run lint` no projeto inteiro | Ainda falha nos quatro erros e cinco avisos preexistentes, detalhados abaixo |
| Playwright no Chrome instalado | 30/30 aprovados |
| Playwright no Edge instalado, fluxos visuais e de mídia | 6/6 aprovados |
| ASTOCK nas larguras 320, 360, 390, 430, 768, 1024, 1366, 1920 e 2560 | Aprovado nos dois temas; sem rolagem horizontal do documento |
| Paisagem 844 × 390; zoom CSS 200% em 1280 px; fonte 200% em 320 px | Aprovado, incluindo correção da largura relativa do monitor e mínimos do grid |
| Vídeo local com mídia sintética exclusiva do teste | Reprodução, pausa, volume, tela cheia, retorno às capturas e ausência de POST/PUT/PATCH aprovados |
| Vídeo inválido e imagem com erro de rede | Erro, nova tentativa e retorno funcional aprovados |
| Modal, seleção, teclado, touch e WebGL indisponível | Aprovados nos testes descritos |
| Regressão institucional | Rotas, destinos, headers, contato, idioma, tema e armazenamento bloqueado aprovados |
| axe-core disponível no ambiente, escopo ASTOCK/portfólio nos dois temas | Nenhuma violação automática detectada; resultados incompletos de contraste/ARIA exigem revisão manual |
| `git diff --check` | Aprovado |
| Prévia de desenvolvimento `http://127.0.0.1:3000/astock` | HTTP 200 |

Lint legado: `react-hooks/set-state-in-effect` em `PortfolioImageCarousel.jsx` e `site-preferences.jsx`, `react-hooks/refs` em `Hero.jsx` e `@next/next/no-html-link-for-pages` no link de retorno já existente em `SiteContentShell.jsx`. As regras não foram desativadas nem esses componentes reescritos para ocultar o diagnóstico.

O arquivo `artifacts/axis-visual-20261112/accessibility.json`, na raiz do workspace, registra o axe e a medição de fonte ampliada: `scrollWidth = 320` em viewport de 320 px. As miniaturas rolam em seu próprio contêiner, sem aumentar a largura do documento.

## Capturas e limites

Capturas do resultado foram geradas pelo Chrome e inspecionadas em mobile/desktop, nos temas claro e escuro. Arquivos na raiz do workspace:

- `artifacts/axis-visual-20261112/astock-390-dark.png`
- `artifacts/axis-visual-20261112/astock-390-light.png`
- `artifacts/axis-visual-20261112/astock-1920-dark.png`
- `artifacts/axis-visual-20261112/astock-1920-light.png`
- `artifacts/axis-visual-20261112/portfolio-390.png`
- `artifacts/axis-visual-20261112/portfolio-1920.png`

As larguras e os gestos são testes automatizados em navegadores desktop, com emulação de touch. Zoom foi emulado com CSS e fonte raiz; não equivale à interação com o controle de zoom de todos os navegadores. Firefox, Safari, Android/iOS físicos, NVDA/JAWS/VoiceOver e fullscreen nativo do iOS não foram testados neste ambiente. Não se declara certificação WCAG, compatibilidade universal ou melhoria de Core Web Vitals sem medição.

Pendências de material: vídeo oficial e legendas; instalador oficial com autorização de distribuição. As capturas reais do CLIPES continuam ausentes no pacote informado, portanto suas apresentações anteriores foram preservadas. Não houve geração de imagens de interface ou substituição por telas fictícias.
