# Matriz de compatibilidade

Ambiente de execução: Windows. Larguras: 320, 375, 390, 768, 1024, 1366, 1920 e 2560 CSS px. Consulte `evidence/summary.json` para resultado e versão observada por projeto.

Após retirar o autenticador em 5/12, foram repetidos os seis projetos a 390px: 6/6 PASS, com sete rotas e foco de login por teclado. A matriz completa de 48 casos abaixo pertence à rodada anterior. O fluxo autenticado atualizado foi validado separadamente em 12 cenários E2E no Chrome.

| Plataforma | Método | Escopo | Limite |
|---|---|---|---|
| Chrome no Windows | Navegador instalado, headless | Regressão pública, administração, acessibilidade e larguras | Não equivale a Chrome físico em outros sistemas |
| Edge no Windows | Navegador instalado, headless | Rotas, reflow, login e teclado | Não inclui todos os fluxos financeiros |
| Firefox no Windows | Binário oficial Playwright | Rotas, reflow, login e teclado | Engine de teste, sem usuário físico |
| WebKit no Windows | Binário oficial Playwright | Rotas, reflow, login e teclado | Não é Safari no macOS |
| Android | Pixel 7 emulado no Chromium | Rotas, toque/contexto móvel e larguras | Android físico — NOT TESTED |
| iOS | iPhone 13 emulado no WebKit | Rotas e contexto móvel | iOS físico — NOT TESTED |
| Safari/macOS | Não disponível | Nenhum teste físico | NOT TESTED |
| Linux e macOS | Não executados | Nenhum teste de sistema real | NOT TESTED |
| NVDA/VoiceOver físicos | Não executados | Testes automáticos não substituem leitura assistiva | NOT TESTED |

Os testes públicos existentes também verificam zoom CSS, texto ampliado, foco em modais, movimento reduzido, WebGL indisponível, galerias e reprodução local de vídeo. As telas administrativas foram inspecionadas por screenshot, tema claro/escuro, teclado e axe-core. Vídeos fornecidos posteriormente exigem revisão de legendas, transcrição e compatibilidade dos codecs.

Não há declaração de compatibilidade universal. Os itens externos e a cobertura adicional permanecem na matriz de pendências.

Toque emulado teve dois cenários adicionais PASS: Pixel 7/Chromium e iPhone 13/WebKit. O teste usa `tap()` para alternar o tema, focar o e-mail e enviar a recuperação, conferindo o retorno de serviço indisponível e o botão novamente habilitado. Reprodução: `node scripts/verify-touch.mjs`, com `PLAYWRIGHT_BROWSERS_PATH` apontando aos binários locais e servidor sintético em 3418. Isso não equivale a toque em hardware físico.

<!-- final-results:start -->
## Execução final observada

| Projeto | Casos PASS / total | Versão observada |
|---|---:|---|
| Chrome | 8/8 | 157.0.8103.79; Windows host; viewport emulation |
| Edge | 8/8 | 158.0.4370.45; Windows host; viewport emulation |
| Firefox | 8/8 | 157.0; Windows host; viewport emulation |
| WebKit | 8/8 | 27.2; Windows host; viewport emulation |
| Android emulado | 8/8 | 157.0.8103.79; Windows host; viewport emulation |
| iOS emulado | 8/8 | 27.2; Windows host; viewport emulation |

Cada projeto percorreu as oito larguras e sete rotas por caso, sem overflow horizontal nem erro JavaScript observado. Login e recuperação foram verificados como telas públicas; CRUD autenticado completo foi exercitado separadamente no Chrome. Os casos móveis são emulação, sem comprovação em hardware físico.
<!-- final-results:end -->
