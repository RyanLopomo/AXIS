# Validação do pacote de screenshots

- 58 PNG e 58 WebP decodificados integralmente; nenhum vazio.
- Dimensões e proporção verificadas em cada par PNG/WebP; imagens completas em 1200 × 900.
- Nenhuma duplicação exata entre pixels dos PNG. SHA-256 de todos os formatos no manifesto.
- Capturas por regiões e verificação de texto antes de salvar excluíram caminhos internos, credenciais e dados reais. Dados fiscais do XML são sintéticos e identificados.
- Hash do SQLite principal preservado. Operações de demonstração verificaram o perfil isolado antes das capturas. Integridade da base demonstrativa: ok.
- Nenhuma alteração em src, Rust, capabilities, CSP ou dependências nesta tarefa. O executável release existente continua separado do perfil de demonstração.
- Compactação do site usa somente uma lista explícita de PNG, WebP, catálogo, manifesto e este relatório. A validação posterior do ZIP compara cada entrada descompactada por SHA-256; resultado em ZIP_VALIDATION.json ao lado deste documento.

Limites: estas são capturas de produto em ambiente de demonstração, não certificação de acessibilidade ou prova de operação em hardware HID. O marcador de homologação faz parte da interface real e permanece visível. A tela integral de Configurações foi omitida por privacidade.
