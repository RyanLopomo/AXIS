# Catálogo de screenshots do Astock

Data: 09/11/2026. Destino: site oficial da Axis. Imagens reais da aplicação Tauri em demonstração, com banco SQLite isolado. Os números são dados sintéticos coerentes; não representam resultados de clientes.

Identificadas dez páginas principais. Nove têm captura integral; Configurações está representada por recortes para excluir caminhos internos. Foram geradas 58 capturas únicas, cada uma em PNG sem perdas e WebP de alta qualidade (sem perdas ou qualidade 92, conforme o menor arquivo). As telas completas têm 1200 × 900 px. Recortes preservam os pixels e dimensões naturais, sem deformação.

Método: executável Tauri debug com frontend compilado, IPC real, núcleo Rust e SQLite. O perfil de captura usa renderização por software; Playwright controla a WebView2 por CDP local; não é frontend em navegador independente e não utiliza cliente injetado. O PNG captura a área cliente real, sem moldura do Windows ou desktop. O aviso nativo de homologação foi preservado. Movimento reduzido foi ativado só na sessão de captura. Leitura por código foi digitada/automatizada; não houve teste de scanner físico.

Não houve mudança de interface para compor as imagens. Recortes de privacidade são capturas de regiões reais, sem remoção de campos, desfoque, filtros ou efeitos. Documentos de fornecedor estão vazios; o XML usa exclusivamente CNPJ fictício de zeros e chave sintética, com indicação SEM VALOR FISCAL.

## Sugestões para o site

| Seção | Imagens |
|---|---|
| Página principal do Astock | 01-dashboard |
| Funcionalidades | 03-produtos, 27-lotes-validades, 31-movimentacoes |
| Galeria do produto | 05-cadastro-produto, 13-fornecedores, 33-relatorios |
| Dashboard | 01-dashboard e 02-dashboard-validades |
| Recebimento | 18-conferencia-mercadorias e 22-confirmacao-recebimento |
| Inventário | 41-inventario-contagem, 45-inventario-divergencias e 56-leitura-confirmada |
| Segurança e backup | 11-descarte-seguro, 35-backup-consistente e 47-finalizar-inventario |

## Arquivos

| PNG original | Versão web | Origem e funcionalidade | Resolução | PNG / WebP (KiB) | Tipo / estado | Uso sugerido |
|---|---|---|---|---|---|---|
| [01-dashboard.png](../original/01-dashboard.png) | [WebP](../web/01-dashboard.webp) | Dashboard: Indicadores reais do banco demonstrativo | 1200 × 900 | 99.3 / 38.9 | Tauri nativo / capturado | Hero da página Astock e demonstração do dashboard |
| [02-dashboard-validades.png](../original/02-dashboard-validades.png) | [WebP](../web/02-dashboard-validades.webp) | Dashboard: Alertas de validade e recebimentos recentes | 1200 × 900 | 100.5 / 36.4 | Tauri nativo / capturado | Seção de funcionalidades |
| [03-produtos.png](../original/03-produtos.png) | [WebP](../web/03-produtos.webp) | Produtos: Catálogo preenchido, custo, preço e saldos | 1200 × 900 | 88.1 / 28.9 | Tauri nativo / capturado | Galeria e controle de estoque |
| [04-produtos-filtro.png](../original/04-produtos-filtro.png) | [WebP](../web/04-produtos-filtro.webp) | Produtos: Filtro por categoria | 1200 × 900 | 82.3 / 29.8 | Tauri nativo / capturado | Funcionalidades de catálogo |
| [05-cadastro-produto.png](../original/05-cadastro-produto.png) | [WebP](../web/05-cadastro-produto.webp) | Produtos: Formulário real de cadastro | 1200 × 900 | 73.9 / 30.0 | Tauri nativo / capturado | Galeria de cadastro |
| [06-cadastro-codigos.png](../details/06-cadastro-codigos.png) | [WebP](../web/06-cadastro-codigos.webp) | Produtos: Códigos compartilhados, FEFO e estados do cadastro | 1200 × 900 | 75.4 / 31.6 | Tauri nativo / capturado | Detalhes de produto |
| [07-edicao-produto.png](../original/07-edicao-produto.png) | [WebP](../web/07-edicao-produto.webp) | Produtos: Edição de um produto demonstrativo existente | 1200 × 900 | 83.8 / 33.6 | Tauri nativo / capturado | Detalhes de catálogo |
| [08-variante.png](../details/08-variante.png) | [WebP](../web/08-variante.webp) | Produtos: Cadastro de variante sem alterar o saldo | 1200 × 900 | 81.3 / 32.7 | Tauri nativo / capturado | Galeria de variantes |
| [09-saida-estoque.png](../details/09-saida-estoque.png) | [WebP](../web/09-saida-estoque.webp) | Produtos: Saída de estoque com motivo e opções de validade | 1200 × 900 | 80.6 / 31.1 | Tauri nativo / capturado | Funcionalidades de movimentação |
| [10-saida-fefo.png](../details/10-saida-fefo.png) | [WebP](../web/10-saida-fefo.webp) | Produtos: Sugestão FEFO obtida do núcleo Rust, sem efetivar a baixa | 1200 × 900 | 85.0 / 34.7 | Tauri nativo / capturado | Demonstração de rastreabilidade |
| [11-descarte-seguro.png](../details/11-descarte-seguro.png) | [WebP](../web/11-descarte-seguro.webp) | Produtos: Confirmação de descarte de formulário | 1200 × 900 | 86.4 / 33.2 | Tauri nativo / capturado | Segurança operacional |
| [12-ajuste-estoque.png](../details/12-ajuste-estoque.png) | [WebP](../web/12-ajuste-estoque.webp) | Produtos: Ajuste com lote, referência e motivo | 1200 × 900 | 82.8 / 32.4 | Tauri nativo / capturado | Galeria operacional |
| [13-fornecedores.png](../original/13-fornecedores.png) | [WebP](../web/13-fornecedores.webp) | Fornecedores: Fornecedores fictícios, sem documentos reais | 1200 × 900 | 64.8 / 26.0 | Tauri nativo / capturado | Seção de fornecedores |
| [14-cadastro-fornecedor.png](../details/14-cadastro-fornecedor.png) | [WebP](../web/14-cadastro-fornecedor.webp) | Fornecedores: Formulário de fornecedor | 1200 × 900 | 67.5 / 27.9 | Tauri nativo / capturado | Galeria de cadastros |
| [15-edicao-fornecedor.png](../details/15-edicao-fornecedor.png) | [WebP](../web/15-edicao-fornecedor.webp) | Fornecedores: Edição de fornecedor fictício | 1200 × 900 | 71.3 / 29.0 | Tauri nativo / capturado | Detalhes de fornecedor |
| [16-recebimentos.png](../original/16-recebimentos.png) | [WebP](../web/16-recebimentos.webp) | Recebimentos: Recebimentos confirmados e rascunhos persistidos | 1200 × 900 | 85.8 / 29.8 | Tauri nativo / capturado | Demonstração de recebimento |
| [17-novo-recebimento.png](../details/17-novo-recebimento.png) | [WebP](../web/17-novo-recebimento.webp) | Recebimentos: Novo rascunho manual | 1200 × 900 | 85.5 / 36.5 | Tauri nativo / capturado | Galeria de recebimento |
| [18-conferencia-mercadorias.png](../original/18-conferencia-mercadorias.png) | [WebP](../web/18-conferencia-mercadorias.webp) | Recebimentos: Itens associados e conversão de caixas para unidades | 1200 × 900 | 85.9 / 36.1 | Tauri nativo / capturado | Demonstração de recebimento |
| [19-associacao-item.png](../details/19-associacao-item.png) | [WebP](../web/19-associacao-item.webp) | Recebimentos: Associação real de SKU, quantidade e custo | 1200 × 900 | 89.1 / 39.4 | Tauri nativo / capturado | Detalhes de conferência |
| [20-conferencia-lotes.png](../details/20-conferencia-lotes.png) | [WebP](../web/20-conferencia-lotes.webp) | Recebimentos: Distribuição por lotes e preservação de valores | 1200 × 900 | 89.1 / 39.4 | Tauri nativo / capturado | Detalhes de recebimento |
| [21-cadastro-rapido.png](../details/21-cadastro-rapido.png) | [WebP](../web/21-cadastro-rapido.webp) | Recebimentos: Cadastro rápido com editor original preservado | 1200 × 900 | 75.5 / 32.2 | Tauri nativo / capturado | Eficiência operacional |
| [22-confirmacao-recebimento.png](../details/22-confirmacao-recebimento.png) | [WebP](../web/22-confirmacao-recebimento.webp) | Recebimentos: Confirmação explícita antes de alterar estoque | 1200 × 900 | 94.8 / 42.8 | Tauri nativo / capturado | Segurança de recebimento |
| [23-cancelamento-rascunho.png](../details/23-cancelamento-rascunho.png) | [WebP](../web/23-cancelamento-rascunho.webp) | Recebimentos: Confirmação destrutiva, sem executar cancelamento | 1200 × 900 | 87.9 / 38.6 | Tauri nativo / capturado | Segurança operacional |
| [24-recebimento-confirmado.png](../original/24-recebimento-confirmado.png) | [WebP](../web/24-recebimento-confirmado.webp) | Recebimentos: Origem e itens de entrada já confirmada | 1200 × 900 | 94.0 / 37.9 | Tauri nativo / capturado | Galeria de recebimentos |
| [25-importacao-xml.png](../original/25-importacao-xml.png) | [WebP](../web/25-importacao-xml.webp) | Importar XML: Entrada para NF-e de compra, processamento local | 1200 × 900 | 60.0 / 24.5 | Tauri nativo / capturado | Seção de importação XML |
| [26-xml-conferencia.png](../original/26-xml-conferencia.png) | [WebP](../web/26-xml-conferencia.webp) | Importar XML: NF-e sintética, associação e confirmação pendente | 1200 × 900 | 75.6 / 31.2 | Tauri nativo / capturado | Demonstração de XML |
| [27-lotes-validades.png](../original/27-lotes-validades.png) | [WebP](../web/27-lotes-validades.webp) | Lotes e Validades: Lotes, origem, saldos e alertas | 1200 × 900 | 96.4 / 35.7 | Tauri nativo / capturado | Galeria e seção de validade |
| [28-lotes-vencidos.png](../original/28-lotes-vencidos.png) | [WebP](../web/28-lotes-vencidos.webp) | Lotes e Validades: Filtro de vencidos calculado pela data local | 1200 × 900 | 80.2 / 34.5 | Tauri nativo / capturado | Demonstração de alertas |
| [29-validade-proxima.png](../original/29-validade-proxima.png) | [WebP](../web/29-validade-proxima.webp) | Lotes e Validades: Lotes próximos do vencimento | 1200 × 900 | 81.2 / 34.9 | Tauri nativo / capturado | Funcionalidades de validade |
| [30-regularizacao-lote.png](../details/30-regularizacao-lote.png) | [WebP](../web/30-regularizacao-lote.webp) | Lotes e Validades: Identificação de saldo sem lote | 1200 × 900 | 92.1 / 38.0 | Tauri nativo / capturado | Rastreabilidade |
| [31-movimentacoes.png](../original/31-movimentacoes.png) | [WebP](../web/31-movimentacoes.webp) | Movimentações: Histórico imutável de entradas e saídas demonstrativas | 1200 × 900 | 90.5 / 31.1 | Tauri nativo / capturado | Controle e auditoria |
| [32-movimentos-filtrados.png](../original/32-movimentos-filtrados.png) | [WebP](../web/32-movimentos-filtrados.webp) | Movimentações: Histórico filtrado por SKU | 1200 × 900 | 81.4 / 29.9 | Tauri nativo / capturado | Detalhes de rastreabilidade |
| [33-relatorios.png](../original/33-relatorios.png) | [WebP](../web/33-relatorios.webp) | Relatórios: Posição de estoque com valores calculados | 1200 × 900 | 76.3 / 28.4 | Tauri nativo / capturado | Galeria e relatório de estoque |
| [34-configuracoes-alertas.png](../details/34-configuracoes-alertas.png) | [WebP](../web/34-configuracoes-alertas.webp) | Configurações: Preferências locais de validade; recorte para excluir caminho privado | 446 × 390 | 10.8 / 6.7 | Tauri nativo / capturado | Configurações |
| [35-backup-consistente.png](../details/35-backup-consistente.png) | [WebP](../web/35-backup-consistente.webp) | Configurações: Comando real de backup local consistente; recorte exclui o caminho do banco | 396 × 123 | 4.9 / 3.5 | Tauri nativo / capturado | Demonstração de segurança e backup |
| [36-diagnostico-leitor.png](../details/36-diagnostico-leitor.png) | [WebP](../web/36-diagnostico-leitor.webp) | Configurações / Fase 0: Leitura e gravação no diagnóstico existente | 429 × 456 | 17.0 / 11.4 | Tauri nativo / capturado | Galeria técnica |
| [37-historico-leituras.png](../details/37-historico-leituras.png) | [WebP](../web/37-historico-leituras.webp) | Configurações / Fase 0: Histórico real das leituras demonstrativas; não é histórico de backups | 797 × 308 | 13.2 / 5.7 | Tauri nativo / capturado | Detalhes do scanner |
| [38-inventario-historico.png](../original/38-inventario-historico.png) | [WebP](../web/38-inventario-historico.webp) | Inventário: Sessão concluída, sem alteração dos saldos | 1200 × 900 | 86.1 / 30.4 | Tauri nativo / capturado | Demonstração de inventário |
| [39-novo-inventario.png](../details/39-novo-inventario.png) | [WebP](../web/39-novo-inventario.webp) | Inventário: Escopo e proteção de estoque durante a contagem | 1200 × 900 | 79.5 / 34.2 | Tauri nativo / capturado | Galeria de inventário |
| [40-inventario-concluido.png](../original/40-inventario-concluido.png) | [WebP](../web/40-inventario-concluido.webp) | Inventário: Contagens anteriores preservadas | 1200 × 900 | 78.1 / 31.9 | Tauri nativo / capturado | Histórico de inventário |
| [41-inventario-contagem.png](../original/41-inventario-contagem.png) | [WebP](../web/41-inventario-contagem.webp) | Inventário: Contagem por código e divergências ainda não aplicadas | 1200 × 900 | 82.2 / 36.2 | Tauri nativo / capturado | Demonstração de inventário |
| [42-inventario-scanner.png](../original/42-inventario-scanner.png) | [WebP](../web/42-inventario-scanner.webp) | Inventário: Leitor em foco, código demonstrativo e quantidade | 1200 × 900 | 82.0 / 36.1 | Tauri nativo / capturado | Demonstração do scanner |
| [43-escolha-lote.png](../details/43-escolha-lote.png) | [WebP](../web/43-escolha-lote.webp) | Inventário: Escolha explícita de lote na contagem | 1200 × 900 | 82.6 / 38.8 | Tauri nativo / capturado | Precisão de inventário |
| [44-codigo-compartilhado.png](../details/44-codigo-compartilhado.png) | [WebP](../web/44-codigo-compartilhado.webp) | Inventário: Código compartilhado exige seleção explícita da variante | 1200 × 900 | 82.6 / 39.2 | Tauri nativo / capturado | Segurança do scanner |
| [45-inventario-divergencias.png](../original/45-inventario-divergencias.png) | [WebP](../web/45-inventario-divergencias.webp) | Inventário: Divergência negativa sinalizada com número e texto | 1200 × 900 | 87.0 / 39.0 | Tauri nativo / capturado | Demonstração de divergências |
| [46-correcao-contagem.png](../details/46-correcao-contagem.png) | [WebP](../web/46-correcao-contagem.webp) | Inventário: Correção física com histórico | 1200 × 900 | 85.1 / 39.8 | Tauri nativo / capturado | Galeria de contagem |
| [47-finalizar-inventario.png](../details/47-finalizar-inventario.png) | [WebP](../web/47-finalizar-inventario.webp) | Inventário: Conferência explícita antes dos ajustes; sem aplicá-los | 1200 × 900 | 90.1 / 30.2 | Tauri nativo / capturado | Segurança operacional |
| [48-cancelar-inventario.png](../details/48-cancelar-inventario.png) | [WebP](../web/48-cancelar-inventario.webp) | Inventário: Cancelamento exige confirmação, sem executá-lo | 1200 × 900 | 90.8 / 30.6 | Tauri nativo / capturado | Segurança operacional |
| [49-eventos-inventario.png](../original/49-eventos-inventario.png) | [WebP](../web/49-eventos-inventario.webp) | Inventário: Eventos persistidos de correção e leitura | 1200 × 900 | 82.8 / 24.5 | Tauri nativo / capturado | Histórico do scanner |
| [50-produtos-continuacao.png](../details/50-produtos-continuacao.png) | [WebP](../web/50-produtos-continuacao.webp) | Produtos: Continuação da tabela e paginação, sem esticar a janela | 1200 × 900 | 90.0 / 21.6 | Tauri nativo / capturado | Galeria de produtos |
| [51-relatorio-continuacao.png](../details/51-relatorio-continuacao.png) | [WebP](../web/51-relatorio-continuacao.webp) | Relatórios: Continuação da posição de estoque | 1200 × 900 | 79.1 / 24.6 | Tauri nativo / capturado | Galeria de relatórios |
| [52-lotes-continuacao.png](../details/52-lotes-continuacao.png) | [WebP](../web/52-lotes-continuacao.webp) | Lotes e Validades: Continuação da lista de lotes e origem | 1200 × 900 | 111.0 / 27.6 | Tauri nativo / capturado | Detalhes de lotes |
| [53-adicionar-item.png](../details/53-adicionar-item.png) | [WebP](../web/53-adicionar-item.webp) | Recebimentos: Inclusão de item no rascunho, ainda não salva | 1200 × 900 | 87.6 / 38.6 | Tauri nativo / capturado | Detalhes de recebimento |
| [54-distribuicao-lote.png](../details/54-distribuicao-lote.png) | [WebP](../web/54-distribuicao-lote.webp) | Recebimentos: Lote em edição e distribuição de unidades; não aplicado | 1200 × 900 | 86.1 / 39.2 | Tauri nativo / capturado | Demonstração de rastreabilidade |
| [55-confirmacao-regularizacao.png](../details/55-confirmacao-regularizacao.png) | [WebP](../web/55-confirmacao-regularizacao.webp) | Lotes e Validades: Revisão de transferência entre saldos; sem confirmar a operação | 1200 × 900 | 96.6 / 40.8 | Tauri nativo / capturado | Segurança de regularização |
| [56-leitura-confirmada.png](../original/56-leitura-confirmada.png) | [WebP](../web/56-leitura-confirmada.webp) | Inventário: Feedback real de contagem gravada via Enter; scanner físico não utilizado | 1200 × 900 | 86.2 / 38.8 | Tauri nativo / capturado | Demonstração do leitor |
| [57-decisao-nao-contados.png](../details/57-decisao-nao-contados.png) | [WebP](../web/57-decisao-nao-contados.webp) | Inventário: Decisão obrigatória para saldos não contados | 1200 × 900 | 90.6 / 35.8 | Tauri nativo / capturado | Segurança de inventário |
| [58-alerta-decisao-zero.png](../details/58-alerta-decisao-zero.png) | [WebP](../web/58-alerta-decisao-zero.webp) | Inventário: Alerta explícito da opção de zerar não contados; sem aplicar | 1200 × 900 | 91.2 / 34.9 | Tauri nativo / capturado | Segurança operacional |

## Telas ausentes ou omitidas

| Tela | Estado | Motivo |
|---|---|---|
| Configurações gerais, captura integral | não capturado | Exibe caminho interno do Windows. Preferências e backup foram capturados por recortes nativos que excluem essa informação. |
| Histórico de backups | não disponível | Não existe esta tela. O histórico capturado é de leituras da Fase 0. |
| Google Drive | não disponível | Módulo ausente nesta versão. |
| Encerramento programado / backup ao encerrar | não disponível | Módulo ausente nesta versão. |
| Atualizações | não disponível | Updater e tela correspondente ausentes. |
| Licenciamento | não disponível | Não existe tela de licenciamento. |
| Alerta de estoque baixo | não disponível | Não há limiar ou regra de estoque mínimo no modelo; não foi inventado indicador. |
| Detalhes de produto como página independente | não disponível | Os dados são apresentados no formulário real de edição, capturado. |

## Consistência e limites

O banco contém 10 SKUs e 592 unidades: 520 em lotes e 72 sem identificação de lote. Produtos, dashboard e relatórios consultam os mesmos movimentos. Os rascunhos não alteraram o saldo. Divergências capturadas ainda não foram aplicadas; inventários demonstrativos foram cancelados após a captura, preservando os saldos. Integridade SQLite: ok. Backup local consistente criado no perfil demonstrativo; o arquivo SQLite fica fora deste pacote.

Tamanhos de imagens: PNG 4617.8 KiB; WebP 1837.1 KiB; total 6454.9 KiB. O manifesto contém nomes, dimensões, tamanhos e SHA-256. Nenhum dado real foi utilizado. SHA-256 do arquivo principal foi conferido antes/depois e permaneceu idêntico.

Problemas resolvidos: o modo padrão de captura do compositor WebView2 omitia algumas camadas de texto; todas as imagens públicas foram repetidas com renderização por software apenas no perfil demonstrativo e captura da superfície visível (`fromSurface:false`). A guarda fiscal sinalizou o CNPJ fictício de zeros; a origem foi conferida e a seção repetida. Não foi substituída imagem por interface artificial. Todos os módulos disponíveis terminaram capturados; eventuais falhas finais estão no manifesto.

Não houve upload ao site. Para publicar, usar preferencialmente os WebP e incluir legenda “Ambiente de demonstração”. O arquivo ASTOCK_SCREENSHOTS_SITE.zip inclui imagens, catálogo e manifesto, sem bancos, segredos, fontes ou logs.
