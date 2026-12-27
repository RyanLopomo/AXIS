# Minijogo "Pegue e ganhe" — integração do protótipo V6

Data: 21/12/2026. Referência: `AXIS_Arcade_V6.html` (protótipo independente, fora do repositório).

## O que mudou

- **Visual da V6 no site.** A máquina é desenhada em Canvas 2D a partir dos assets do protótipo, convertidos de PNG para WebP em `public/game/`: de 6,2 MB para 402 KB. Inclui:
  - o gabinete com a superfície turquesa lisa;
  - as cápsulas robóticas com gravidade e colisão;
  - a garra articulada;
  - o joystick e o botão vermelho com a plaquinha PEGAR;
  - as faíscas, a revelação do prêmio com GSAP e os sons opcionais (Web Audio, desligados por padrão).
- **Módulos do jogo**, em `src/components/game/arcade/`:
  - `assets.js` carrega as imagens sob demanda, com nova tentativa se falhar;
  - `capsules.js` desenha as cápsulas;
  - `engine.js` cuida da física, do desenho e da animação;
  - `sound.js` gera os sons;
  - `CapsuleIcon.jsx` mostra as cápsulas na lista de prêmios e na revelação.
- **Popup.** `ClawGame.jsx` foi reescrito sobre esses módulos. `LazyClawGame.jsx` só baixa o código e as imagens do jogo quando o popup abre. O botão "Comprar" da página de venda, o botão flutuante "Jogada grátis" e a página de teste usam `LazyClawGame`.
- **Servidor** (`src/server/game.ts`). `GET /api/game` passa a devolver `pending`: o prêmio já sorteado e ainda não resgatado neste aparelho, lido do banco pelo cookie HttpOnly de resgate. Quem fecha o jogo no meio da animação vê o prêmio ao reabrir.

## Regras de negócio preservadas

- **Sorteio:** acontece só no servidor. O navegador envia `{}` e não manda nenhum valor. A animação leva a garra até uma cápsula do desenho do prêmio devolvido pelo servidor.
- **Percentuais:** os do protótipo (5 a 30%) não são usados. A lista e a revelação mostram os prêmios do servidor. Na demonstração local aparecem os prêmios "Exemplo" do servidor, com o aviso de que não geram desconto.
- **Inalterados:** limite por aparelho e endereço, trava no banco, origem obrigatória, resgate com Google, reserva e uso único do desconto no checkout.
- **Desenho de cada prêmio:** cada prêmio ativo recebe um dos 6 desenhos pela ordem da lista pública. Com mais de 6 prêmios, os desenhos se repetem.

## Testes

| Teste | Resultado |
| --- | --- |
| Lint, typecheck e build de produção | PASS |
| Testes unitários de sorteio, login e desconto (11) | PASS |
| Regressão do site (Playwright, 45 testes × Chromium e WebKit) | PASS, com 2 falhas instáveis fora do minijogo; detalhes abaixo |
| Garra (teclado, joystick por toque, setas), captura e revelação: Chromium e WebKit, desktop, celular e tablet, com e sem movimento reduzido | PASS (24 cenários) |
| Uma requisição por jogada mesmo com Espaço duplo e cliques repetidos | PASS |
| Sem erro de console em todos os cenários | PASS |
| Fechar no meio da animação: o laço de quadros para (0 quadros depois de fechar) e a rolagem da página volta | PASS |
| Sem internet: mensagem própria e nova tentativa | PASS |
| Erro da API (503): nenhum prêmio é mostrado | PASS |
| Resposta adulterada (percentual inválido): nenhum prêmio é mostrado | PASS |
| 30 jogadas com corpo, consulta e cabeçalhos adulterados: o servidor só devolve os prêmios dele | PASS |
| Produção: jogada vinda de outra origem é recusada (403) | PASS |
| Produção sem banco: jogo indisponível, botão oculto, página de teste com 404 | PASS |
| Produção: código e imagens do jogo não carregam nas páginas antes de abrir | PASS |
| Jogadas duplicadas, prêmio pendente e checkout com banco real | PASS em 21/12/2026: ver "Fluxos com banco real" |

**Falhas instáveis na regressão.** Em uma rodada, `astock.spec.ts` (portfólio da home e o teste de 1920 px) falhou uma vez em um navegador e passou na rodada seguinte. Essas falhas estão fora do minijogo.

**Correção feita durante os testes.** No WebKit headless o canvas podia ficar em branco depois de um redimensionamento, porque o navegador atrasa os quadros. Agora o motor redesenha na hora quando o tamanho muda.

## Evidências

Em `docs/evidence/minigame/`:
- `site-<navegador>-<tamanho>.png`: o site, com a máquina e com o prêmio revelado;
- `v6-<navegador>-<tamanho>.png`: o protótipo, nos mesmos tamanhos, para comparar;
- `results.json`: o resultado de cada verificação.

## Ajustes posteriores (mesma data)

- **Luva no joystick.** Uma luva 3D desenhada em canvas (`arcade/glove.js`) segura a bola enquanto o jogador arrasta. O cursor some nesse momento e volta ao soltar. A luva tem animação de pegar e soltar, sem animação com movimento reduzido.
- **Setas ← → removidas do painel.** A garra se move pelo joystick arrastado e pelas setas do teclado.
- **Abertura e fechamento.** O popup nasce do botão clicado (`openOrigin.js`) e volta para ele ao fechar (GSAP, 0,9 s e 0,7 s). Com movimento reduzido, só um fade.
- **Cursor dentro do jogo.** O anel do cursor do site ficava atrás do popup, e o cursor sumia. Agora o cursor do sistema volta dentro do jogo.
- **Navbar.** Idioma e tema viraram switches "squish" (`src/components/ui/SquishSwitch.jsx`, adaptado do React Bits; a licença do React Bits não foi conferida).
- **Páginas de produto.**
  - Abertura "scroll expand" (`ProductExpand.jsx`): a imagem do card do portfólio cresce até a moldura dela, e a moldura cresce até a tela inteira ao rolar.
  - Vindo da home, a página agora abre no topo. Antes abria na altura em que a home estava.

## Auditoria (revisão independente + testes)

Uma revisão independente leu todas as mudanças ainda não salvas em commit e não achou defeito grave. O que ela apontou e o que foi feito:

| Achado | Gravidade | Situação |
| --- | --- | --- |
| Switch podia alternar duas vezes num toque (celular) | Médio | Corrigido: o clique é quem alterna; o arrasto ignora o clique seguinte |
| Resposta da jogada perdida (rede caiu) permitia uma segunda jogada grátis no primeiro acesso | Médio | Corrigido: `GET /api/game` já entrega o cookie HttpOnly do jogador; a nova tentativa recebe 409. O prêmio da resposta perdida não é recuperável, porque o cookie de resgate vinha nessa resposta |
| Botão flutuante sumia com prêmio pendente e não atualizava depois de jogar pelo "Comprar" | Médio | Corrigido: aparece também com prêmio pendente e relê o estado quando qualquer popup fecha |
| Foco saía do popup quando o estado do jogo mudava | Baixo | Corrigido: o efeito de teclado/foco roda só ao abrir |
| Foco caía no `<body>` quando o botão flutuante sumia | Baixo | Corrigido: o botão só some quando perde o foco |
| `priority` descontinuado no Next 16 | Baixo | Corrigido: `preload` |
| Abertura do produto recalculava layout a cada quadro | Baixo | Corrigido: só `transform` e `clip-path` |
| Ícone do botão flutuante balançava sem parar | Baixo | Corrigido: balança duas vezes |
| Captura ficava pendente se o motor fosse destruído | Baixo | Corrigido: a promessa termina no `destroy()` |
| A imagem da abertura do produto baixa mesmo com movimento reduzido (fica oculta) | Baixo | Aceito: uma imagem já usada no site |
| Faltam testes de `pending` e do 409 com banco | Baixo | Corrigido: `tests/commerce/game-db.test.ts` |

| Teste (depois das correções) | Resultado |
| --- | --- |
| Lint (0 erros; 6 avisos antigos, fora destas mudanças) e typecheck | PASS |
| Testes unitários (11) | PASS |
| Build de produção | PASS |
| Regressão do site, 45 testes × Chromium e WebKit | PASS (45/45 nos dois) |
| Evidências do minijogo (`results.json`) | PASS (55 PASS, 0 FAIL) |
| Abertura do produto: palco preso, moldura alinhada com o card, celular sem rolagem lateral, oculta com movimento reduzido | PASS |
| Cookie do jogador no GET e botão flutuante com prêmio pendente | PASS com banco local (ver "Fluxos com banco real") |
| Foco ao sumir o botão flutuante | NOT TESTED com banco: coberto só por revisão de código |

**Regressão encontrada e corrigida na auditoria.** A primeira rodada teve 24 falhas por navegador. Os testes procuravam os botões antigos de idioma e tema. Os seletores passaram a buscar os switches, com as mesmas verificações. O menu do celular voltou a fechar ao trocar o idioma, como antes.

## Fluxos com banco real (21/12/2026)

Ambiente: PostgreSQL 19 beta local descartável (binário do `embedded-postgres` 19.0.0-beta.20; a versão de produção pode ser outra), dados em D:, porta só em 127.0.0.1) com as 7 migrations aplicadas por CLI (`scripts/database.ts migrate` e `seed`). Segredo e credenciais Google, Stripe e Mercado Pago sintéticos, gerados para a execução; nenhuma chamada saiu da máquina. O `.env.local` não foi usado. O banco foi desligado e apagado ao fim.

**Integração (node:test, `tests/commerce/game-db.test.ts`, schema isolado por execução): 11/11 PASS**

| Fluxo | Resultado |
| --- | --- |
| Jogo desligado por padrão: sem prêmios, sem cookie, jogada recusada | PASS |
| GET com jogo ligado entrega `axis_player` HttpOnly/SameSite=Lax; token fora do corpo; pesos não expostos; prêmio de peso 0 fora da lista | PASS |
| Jogada exige a origem do site (outra origem e sem origem: 403, nada gravado) | PASS |
| Uma jogada por aparelho: sorteio no servidor ignora prêmio enviado pelo cliente, grava snapshot, segunda jogada 409 | PASS |
| Resposta perdida: nova tentativa no mesmo aparelho recebe 409, nunca um segundo prêmio | PASS |
| 6 jogadas simultâneas do mesmo aparelho: exatamente 1 prêmio (1×200, 5×409) | PASS |
| Prêmio com peso 0 nunca sorteado (25 aparelhos) | PASS |
| Prêmio pendente exige cookie do jogador e do prêmio; some quando expira | PASS |
| Login Google (troca de código simulada) resgata o prêmio uma vez e o desconto aparece na conta | PASS |
| Resgate com conta conectada: idempotente, um prêmio por cliente, não transferível; sem login 401, outra origem 403 | PASS |
| Checkout: desconto só no e-mail da conta, reservado no pedido, mesma chave não reserva duas vezes, volta ao cancelar, consumido ao aprovar, uso único | PASS |

**Suíte de comércio completa com banco: 93/94 PASS.** A falha é `backup can be restored into a second isolated PostgreSQL schema`: BLOCKED, o teste usa `docker exec` e o Docker não foi ligado (pouco espaço em C:). O teste `migrations are repeatable` esperava 5 migrations e falhava com as 7 atuais; a contagem foi atualizada para 7 em `tests/commerce/core.test.ts`.

**Navegador com o build de produção ligado ao banco (Chromium e WebKit): 22/22 PASS** (`docs/evidence/minigame/results-db.json`, `db-*-premio.png`, `db-*-pendente.png`): cookie do jogador antes de jogar, botão flutuante visível, prêmios do banco na lista, prêmio real revelado com uma única jogada de corpo vazio, botão de resgate com Google, botão mantido e prêmio pendente reexibido ao reabrir, segunda jogada 409, início do login Google com PKCE, sem erros de console.

**Não testado:** login no Google de verdade e pagamento em provedor real (BLOCKED: exigem contas reais; a troca de código e o provedor foram simulados), restauração de backup (BLOCKED: Docker), celular físico.

## Rolamento suave (21/12/2026)

Pedido após teste no celular. `src/components/SmoothScroll.jsx`, montado em `app/layout.jsx`, usa a biblioteca Lenis 1.3.32 (MIT, sem dependências). Foi escolhida em vez do ScrollSmoother do GSAP porque mantém a rolagem nativa: a navbar fixa, o palco `sticky` da página de produto e o ScrollTrigger continuam funcionando sem mudanças.

- Roda do mouse e trackpad com suavização (`lerp` 0,1); no toque, a página acompanha o dedo e desliza com embalo ao soltar (`syncTouch`).
- Com "reduzir movimento" ligado, a rolagem fica 1:1 e as rolagens programadas são instantâneas.
- Quando um popup trava a página (`body` com `overflow: hidden`: jogo, galerias), o Lenis pausa e o popup rola de forma nativa.
- Listas e carrosséis com rolagem própria rolam sozinhos. Clicar num link interrompe o embalo.

| Verificação (dev, Chromium) | Resultado |
| --- | --- |
| Roda: um giro de 600 px desliza 156, 302, 400 … 595 px em ~700 ms | PASS |
| Toque (375×812): acompanha o dedo até 288 px e desliza com embalo até 420 px | PASS |
| Jogo aberto: a roda não move a página (classe `lenis-stopped`); ao fechar, volta a rolar | PASS |
| Card da home para `/astock`: abre no topo (scrollY 0) e a expansão acompanha a rolagem por toque | PASS |
| Lint e typecheck | PASS |
| Build de produção e regressão Playwright (Chromium 45/45, WebKit 45/45, com movimento reduzido) | PASS |
| Celular físico (iOS/Android) | NOT TESTED nesta execução: depende do teste do proprietário |


## Painel admin do minijogo (21/12/2026)

Nova seção **Minijogo** no painel (`app/admin/GameAdmin.jsx`; servidor em `src/server/game-admin.ts`; rotas `GET game`, `POST game-settings`, `game-prize`, `game-prize-delete` em `app/api/admin/[...path]/route.ts`).

- **Situação:** liga e desliga o jogo. Exige sessão, origem e CSRF, como toda mutação do painel, e **senha confirmada nos últimos 5 minutos**; o campo de senha aparece na própria tela. O jogo nunca fica ligado sem pelo menos um prêmio ativo com peso maior que zero. Mostra se o login Google está configurado e um aviso para confirmar exigências legais com o jurídico.
- **Prêmios:** criar, editar, desativar e excluir (nome, % de desconto, peso, validade em dias, cor da cápsula). A tabela mostra a chance real (peso ÷ soma dos pesos ativos), e o formulário mostra a prévia da chance ao digitar. Prêmio já sorteado não pode ser excluído, só desativado. Quem já ganhou mantém o prêmio original (snapshot).
- **Resultados (dados reais do banco):** jogadas, jogadas em 7 dias, prêmios guardados na conta, prêmios expirados sem resgate, descontos usados em compras pagas sem reembolso total e total concedido em centavos; jogadas por dia nos últimos 14 dias.
- **Integridade:** trava única no banco para as alterações do painel. A jogada trava a configuração em modo compartilhado (`FOR SHARE`), então um prêmio não some entre o sorteio e a gravação. A versão de cada item usa `clock_timestamp()`: edição em outra aba responde 409, e o formulário oferece "Carregar a versão atual" ou "Manter meus valores". Toda alteração vai para a auditoria.
- **Interface:** labels em todos os campos, foco levado ao formulário aberto, alvos de 44px, aviso de alterações não salvas, botões bloqueados durante o envio, estados vazio, erro e sucesso, sem rolagem lateral no celular.

| Verificação | Resultado |
| --- | --- |
| Integração com banco real (`tests/commerce/game-admin.test.ts`): autorização, CSRF e origem; estado inicial; não liga sem prêmio; validação e campos extras; criar e ligar refletindo no site sem pesos; senha recente (428); versão antiga (409); último prêmio sorteável protegido; desativação concorrente; histórico preservado; exclusão e auditoria; estatísticas com dados reais (reembolso fora); exclusão disputando com 8 jogadas simultâneas; desligar some do site | PASS 14/14 |
| Jogo + admin juntos (`game-db` + `game-admin`) | PASS 25/25 |
| Navegador com build de produção e banco (Chromium e WebKit): login, validação, prévia da chance, tabela 75%/25%, ligar, site público, recusa do último prêmio, senha na tela ao desligar, exclusão, celular sem rolagem lateral (`results-admin.json`, `admin-minijogo-*.png`) | PASS 28/28 |
| Revisão independente: 0 alto, 6 médios, 2 perguntas, todos tratados (trava compartilhada na jogada, erro 23503 virando 409, `clock_timestamp()`, conflito no formulário, foco, reembolso nas estatísticas, aviso jurídico neutro, testes com dados reais) | PASS |
| Lint e typecheck | PASS |
| Suíte de comércio completa com banco | PASS 105/106 (restauração de backup BLOCKED: exige Docker) |
| Regressão pública (build de produção, sem banco) | Chromium 45/45 PASS. WebKit 44/45: `launch.spec.ts` acusou um erro de página uma vez, sem a mensagem completa no log. Não reproduziu: o arquivo passou 5 vezes seguidas no WebKit (60/60) e 15 aberturas das 3 páginas não tiveram erro. Causa identificada em 23/12/2026: o teste trocava de página com a chamada `/api/game` em curso, e o WebKit registra o corte como erro de página. Sem efeito para o visitante. O teste passou a esperar a rede terminar: WebKit 45/45 |

## Pendências

- Repetir os fluxos no banco de homologação com login Google e pagamento em modo de teste dos provedores.
- ~~Painel admin para prêmios~~ (feito em 21/12/2026), chances e validade.
- Conferir a licença do React Bits antes de publicar.
- Testar o switch num celular de verdade (o toque foi testado só em emulação).
