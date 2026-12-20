# Navegação contextual única do ASTOCK

12/11/2026. Esta atualização substitui a interpretação anterior de manter os comandos institucionais no ASTOCK. O acabamento original Liquid Glass foi preservado; os comandos agora correspondem ao produto.

## Implementação

- `Navbar` e `DynamicNavigation` continuam sendo a única implementação da barra. Os itens são configuráveis por página; o padrão permanece institucional.
- `astockNavigationItems`, em `src/data/navigation.js`, define os quatro destinos locais e suas traduções. O logo AXIS aponta para `/`.
- A segunda barra `.astock-section-nav` foi removida do componente e dos estilos.

| Comando | Destino real |
| --- | --- |
| Visão geral / Overview | `#visao-geral` |
| Funcionalidades / Features | `#funcionalidades` |
| Como funciona / How it works | `#como-funciona` |
| Download | `#download` |

A seção existente “Como funciona” recebeu um ID próprio. O ID anterior do título `astock-how` continua presente para preservar links existentes. Não houve alteração do conteúdo dos produtos.

## Espaço, rolagem e acessibilidade

- `ResizeObserver` observa o `border-box` completo da barra. A altura real, incluindo espaçamentos e menu móvel, alimenta `--axis-navigation-height` no wrapper do ASTOCK.
- O conteúdo reserva essa altura mais 24 px. Antes da medição, há uma reserva inicial em `rem`, que acompanha fontes ampliadas. Não depende de uma altura fixa de 104 px após a montagem.
- As âncoras usam a mesma variável para `scroll-margin-top`. O clique na navbar fecha primeiro o menu móvel e mede a barra fechada antes de calcular o destino. Assim, a altura do menu aberto não distorce o deslocamento final.
- Cada destino recebe foco programático sem uma segunda rolagem. Os modificadores Ctrl/Cmd continuam permitindo a navegação nativa. O movimento reduzido usa salto imediato em vez de rolagem suave.
- A seção atual é acompanhada durante a rolagem, com `aria-current="location"`, sublinhado e peso de fonte. A indicação não depende apenas da cor.
- O menu móvel existente reúne os quatro comandos, PT/EN e tema. Escape fecha o menu e devolve foco ao botão. O painel tem rolagem própria quando necessário em paisagem.
- Os tokens de vidro, blur, bordas, reflexos, sombra e formato arredondado não foram substituídos. As outras páginas mantêm seus comandos institucionais e comportamento anterior.
- Cursor nativo, monitor físico, vídeo local, screenshots e fundos diurno/noturno foram preservados.

## Arquivos

Atualizados: `src/data/navigation.js`, `src/components/layout/Navbar.jsx`, `src/lightswind/dynamic-navigation.jsx`, `src/components/layout/SiteContentShell.jsx`, `src/components/content/AstockPage.jsx`, `src/components/content/AstockDemoMonitor.tsx`, `src/product-showcase.css` e `tests/public-site/astock-corrections.spec.ts`.

Criado: `tests/public-site/astock-navigation.spec.ts`. Este relatório registra a implementação atual; os relatórios anteriores descrevem as etapas anteriores.

## Validação executada

- Chrome, contra a prévia real na porta 3000: **48 testes aprovados** na suíte pública completa.
- Edge: **oito cenários aprovados**, cobrindo as seis larguras e a medição dinâmica/rolagem. Um teste foi ajustado para inspecionar somente a árvore da aplicação, excluindo a navegação das ferramentas do Next em desenvolvimento; esse cenário foi reexecutado e passou.
- Larguras: 320, 390, 768, 1024, 1366 e 1920 px, nos dois temas; matriz de regressão adicional em 360, 430 e 2560 px.
- Todos os comandos apontam para elementos reais, recebem foco no destino e mantêm o título abaixo da barra. Ausência de navegação secundária e overflow horizontal verificadas.
- Medição revalidada ao abrir/fechar o menu, redimensionar, ampliar fonte para 200% e alterar o espaçamento da barra. Rolagem manual atualiza a seção indicada.
- Regressões de navbar institucional, cursor, teclado, touch, modal, mídia, download indisponível, idiomas e temas aprovadas.
- TypeScript e lint direcionado dos componentes de navegação, conteúdo e testes verificados: sem erros. Permanece o aviso preexistente do `<img>` usado pelo logo original; o ramo institucional de `SiteContentShell` mantém o diagnóstico legado já documentado.
- O lint geral possui os quatro erros preexistentes já registrados nos relatórios anteriores; não foram ocultados ou desativados.
- Build Next.js aprovado, incluindo geração das rotas e verificação de tipos.
- Após o build, a prévia foi reiniciada e três testes foram repetidos na porta 3000: cursor, medição de altura e indicação de seção durante a rolagem, todos aprovados.

Capturas da execução, na raiz do workspace: `artifacts/axis-contextual-navigation-20261112/astock-390-dark.png`, `astock-390-light.png`, `astock-1920-dark.png` e `astock-1920-light.png`. As capturas foram inspecionadas em mobile e desktop; as verificações de foco/âncoras e cursor usam interação no navegador, não apenas imagens.

O menu móvel aberto foi registrado em `artifacts/axis-contextual-navigation-20261112/astock-mobile-menu.png`.

Testes móveis são emulação em navegadores desktop. Não houve teste físico Android/iOS, Safari ou Firefox neste ciclo. Não houve publicação, alteração de domínio, permissões, dependências ou dados jurídicos.
