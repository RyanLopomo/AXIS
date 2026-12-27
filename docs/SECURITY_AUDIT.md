# Auditoria de segurança

Escopo: código do site, histórico Git, dependências e ambiente local sintético. Produção, contas de pagamento, R2 e infraestrutura compartilhada não receberam testes ofensivos. ASVS nível 2, OWASP Top 10, API Security e WSTG orientam a análise; **não há certificação integral de ASVS**.

## Dependências

Auditoria inicial: 14 nós de dependência afetados, sendo 2 críticos, 4 altos e 8 moderados. Houve atualização compatível, incluindo Next.js 16.5.0, ESLint compatível, Sharp e dependências transitivas. Auditoria posterior: zero reportados pelo npm no momento da execução. Isso não prova ausência de vulnerabilidade desconhecida.

## Achados de código e correções

| Achado | Severidade | Correção | Evidência |
|---|---|---|---|
| Resposta de checkout sobrescrevia webhook aprovado | Alta | Atualização condicional de estado e vínculo remoto | webhook-before-response |
| Preferência MP tratava primeira tentativa como transação única | Alta | Ledger por provedor/transação e identificação de cobrança adicional | Tentativa recusada seguida de aprovação; duplicados |
| Consulta antiga podia restaurar acesso após disputa | Alta | Consulta e aplicação serializadas sob lock remoto na mesma transação | provider reads serialized |
| Primeiro evento terminal atrasado não conciliava pedido | Alta | Estados finais verificados aceitos sem entrega indevida | Initial refund/dispute/chargeback |
| Recuperação de senha concorrente podia permitir login com credencial antiga | Alta | Revalidação da senha e conta ativa sob lock antes de criar sessão | Password recovery racing with login e reauthentication |
| Vídeo com assinatura válida e contêiner vazio passava | Média | Parser de trilhas, dimensões e pacotes, com limites | MP4 de 40 bytes rejeitado |
| Senha repetida longa era aceita | Média | Rejeição de padrões repetidos/comuns | Política de senha |
| Corpo podia ser lido integralmente antes do teto | Média | Limite em stream antes de JSON/multipart/assinatura | Payload sem Content-Length |
| Exclusão de mídia concorria com publicação | Média | Lock compartilhado e validação de referências no save | Mídia excluída não publicável |
| Reserva de reembolso desconsiderava soma com reembolso externo | Média | Reembolsado confirmado mais reservas não reconciliadas | Saldo externo + reserva |
| Primeiro evento parcial gerava acesso diferente da sequência normal | Média | Política uniforme de direito remanescente | Partial refund como primeiro evento |
| Worker podia somar I/O além do tempo da função | Média | Deadline, teto global de inspeções e timeouts menores | Orçamento de envio esgotado |
| CLI podia exibir a chave MFA em stdout redirecionado | Média | Exigir stdin e stdout interativos antes dos prompts | Revisão de 5/12: comando com redirecionamento rejeitado, arquivo sem conteúdo |
| Rehash legado podia recusar senha antiga com erro genérico | Média | Hash forte atualizado com histórico; senha fraca exige recuperação explícita com HTTP 428, sem criar sessão | Integração com dois hashes legados sintéticos |

Contagem atualizada em 5 de dezembro de 2026: cinco achados altos e nove médios tratados no código, incluindo a revisão independente, a regressão adicional de recuperação concorrente, a proteção do terminal de cadastro e o tratamento de hashes legados. O provisionamento MFA pertence ao histórico: a funcionalidade foi removida por instrução do proprietário. Os impedimentos externos continuam impedindo qualificação para produção. Os snapshots anteriores em `evidence/summary.json` mantêm os números das respectivas rodadas.

## Controles verificados localmente

Autorização em cada API administrativa; senha forte e confirmação nas operações sensíveis; sessões expiradas/revogadas; origem e CSRF; rate limiting transacional; consultas parametrizadas; allowlists; snapshots de preço; direitos por compra; assinatura de webhook; idempotência e concorrência; auditoria append-only; erro genérico sem stack/segredo; não armazenamento de cartão/CVV; respostas privadas `no-store`.

Em 5/12/2026, o proprietário solicitou remover o autenticador. O sistema passa a ter autenticação de um fator, dependente da proteção de uma senha exclusiva. Foram mantidos os controles acima, e a migration 005 limpa chaves antigas e revoga sessões anteriores à mudança. Não se declara que uma senha oferece a mesma resistência de dois fatores a credenciais furtadas. Nenhuma validação de código foi simplesmente ignorada: geração, campos, contratos e dependências foram retirados.

Senhas novas usam scrypt N=131072, r=8, p=1, salt independente e chave de 64 bytes. O custo segue a [orientação OWASP para armazenamento de senhas](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). O formato é versionado e a validação de hash antigo permite atualização controlada após autenticação válida.

CSP por requisição usa nonce de script. Estilos inline permanecem permitidos para a interface existente; imagens/vídeos HTTPS permitidos correspondem a conteúdo editorial do administrador. O editor não injeta HTML. Fontes foram hospedadas localmente. A proteção de página não depende de robots/noindex.

O teste de CSP injeta um script sem nonce no HTML da resposta e confirma seu bloqueio, enquanto o painel continua funcionando. Injeção feita a partir de execução JavaScript já confiável não é o mesmo cenário: `strict-dynamic` permite carregamentos por scripts confiáveis, conforme [CSP nível 3](https://www.w3.org/TR/CSP3/). Foram procurados sinks de HTML/script no código de aplicação; dados do CMS continuam como texto.

O scan focado de segredos leu 972 blobs históricos e arquivos da árvore de trabalho, sem reproduzir valores. Nenhum padrão de credencial foi encontrado. Arquivos binários/grandes foram contabilizados como excluídos; isso não equivale a Gitleaks completo nem garante ausência de segredo de formato desconhecido. Veja `evidence/secret-scan.json`.

## Limitações e acompanhamento

Validação real das assinaturas/contas, métodos de pagamento, disputas, R2, e-mail e licenciamento permanece BLOCKED. Chaves, permissões do banco e do bucket, backups do serviço gerenciado, retenção, rotação e resposta a incidentes precisam ser verificados no ambiente final. Links já emitidos podem permanecer válidos até seu curto prazo; revogação não remove cópias já baixadas.

As alterações factuais sobre fontes locais não substituem atualização comercial da privacidade. Pedidos/e-mails e provedores exigem revisão do responsável antes de ativação. Referência oficial: [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm) e [Decreto 7.962/2013](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm).

## Login do painel com Google (23/12/2026)

Pedido do proprietário. Código com PKCE, `state` e `nonce` em cookie assinado de 10 minutos, próprio do painel (a assinatura do login de cliente não é aceita, e vice-versa). Só entra a conta autorizada pelo terminal; o `sub` é gravado no primeiro acesso, permitido por 1 hora após a autorização. Nenhuma conta é criada pela web. Trocar ou retirar a conta revoga as sessões.

**Decisão:** a documentação do Google informa que não há suporte a pedidos de reautenticação. Por isso a sessão aberta pelo Google nasce sem identidade recente, e reembolso, versões, encerramento de sessões e ligar/desligar o minijogo continuam exigindo a senha do painel.

**Risco aceito:** quem controlar a conta Google autorizada entra no painel e executa as operações que não pedem senha: consultar pedidos e e-mails de clientes, publicar ou excluir produtos, conteúdo, mídia e prêmios. Isso já valia para uma sessão aberta por senha. A senha reserva permanece como segunda porta de entrada.

| Verificação | Resultado |
| --- | --- |
| Integração com banco (`tests/commerce/admin-google.test.ts`) | PASS 10/10 |
| Navegador com build de produção, Chromium e WebKit, e comando do terminal (`docs/evidence/admin-google/`) | PASS 21/21, com Google simulado |
| Suíte de comércio com banco | PASS 117/118 (restauração de backup BLOCKED: exige Docker) |
| Regressão pública, build de produção | PASS: Chromium 45/45, WebKit 45/45 |
| Revisão independente | 0 alto, 4 médios: prazo do primeiro vínculo e limite de tentativas separado corrigidos; acesso só com Google e lista de operações sensíveis registrados como risco aceito |
| Login com o Google real | NOT TESTED: depende das credenciais do proprietário |

**Senha do painel (27/12/2026):** por pedido do proprietário, o mínimo passou de 15 para 10 caracteres. Continuam o bloqueio de senhas comuns e repetidas, o limite de tentativas e o scrypt.
