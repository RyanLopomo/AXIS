# Matriz de conformidade

Os três arquivos de `Desktop/Regras` foram inventariados e lidos integralmente antes de alterações. Nenhum original foi modificado. `AGENTS.md` foi criado no repositório correto. A presença de um controle não certifica conformidade integral com ASVS ou WCAG.

| Regra | Origem | Implementação | Evidência / estado |
|---|---|---|---|
| Diagnosticar e preservar alterações | AGENTS global §0; Toolkit §1 | Branch dedicada, patches e ZIP anteriores | PROJECT_CONTEXT — PASS |
| Manter stack e integrações existentes | Toolkit §0 e §6 | Next/React preservados; produtos migrados | Seed e regressão pública — PASS |
| Sem serviços pagos não autorizados | Três documentos | PostgreSQL local isolado; nenhuma conta criada | Nenhuma contratação — PASS |
| Segurança e integridade primeiro | AGENTS §0/5 | Autorizações, constraints, locks, snapshots e idempotência | Testes de comércio — PASS local |
| Autenticação sem aplicativo autenticador | Instrução explícita do proprietário em 5/12/2026, posterior ao briefing inicial | Senha forte, confirmação de senha, rate limiting, CSRF, sessões revogáveis e reautenticação; TOTP removido | Rodada atual: backend 72, E2E 12 e compatibilidade 6 — PASS |
| Valores e indicadores reais | AGENTS §2; Playbook §3 | Agregações SQL; vazio e receita líquida indisponível | Dashboard/E2E — PASS |
| Hick e divulgação progressiva | AGENTS §1 | Seções e grupos de edição; campos técnicos em detalhes | Screenshots — PASS no escopo inspecionado |
| Fitts e Jakob | AGENTS §1 | Alvos de 44px, labels, busca, formulários e tabelas convencionais | E2E e axe — PASS no escopo testado |
| Proximidade, Miller e Von Restorff | AGENTS §1 | Grupos por tarefa e ação principal de publicação | Inspeção visual — PASS parcial |
| Tesler, Occam e Doherty | AGENTS §1 | Checkout hospedado, padrões seguros, feedback de carregamento | E2E/chaos — ver QA_REPORT |
| Murphy e edições protegidas | AGENTS §1/2 | Confirmação de saída, campos preservados em falhas e renovação de sessão | Testes de falha e expiração |
| Sem HTML arbitrário no CMS | AGENTS §5 | Schemas, preservação de estrutura e renderização como texto | Teste XSS/E2E — PASS |
| Segredos fora do frontend/Git/logs | AGENTS §5; Toolkit §5 | Variáveis protegidas; painel retorna estados; scan redigido | security-scan.json — PASS no conjunto de padrões |
| Upload seguro | AGENTS §5; Playbook §6 | Limite no stream, MIME/extensão, Sharp e parser de vídeo | Casos de arquivo corrompido — PASS |
| Backup e restauração | AGENTS §5/6 | pg_dump e restauração em schema isolado | Teste de restauração — PASS local |
| WCAG 2.2 AA | AGENTS §3; Playbook §7 | Semântica, foco, labels, temas e reflow | Axe/E2E; leitor físico — NOT TESTED |
| Medir antes/depois | AGENTS §4 | Lighthouse e medições de navegação local | PERFORMANCE_REPORT; campo — NOT TESTED |
| Movimento reduzido | AGENTS §2 | Movimento reduzido e abertura sem rolagem forçada | Regressores de navegador |
| Cursor decorativo | AGENTS §2; Playbook §3; pedido atual de preservação | Cursor legado preservado nas páginas existentes, sem introduzi-lo no painel | PASS com exceção de compatibilidade; regressão exige o comportamento original |
| APIs oficiais e versões verificadas | AGENTS §7 | SDKs oficiais, documentação consultada e lockfile | PAYMENT_SETUP; sandbox — BLOCKED |
| Auditoria independente | Toolkit §7 | Revisão read-only especializada e testes de regressão | SECURITY_AUDIT e PENTEST_REPORT |
| Não maquiar resultados | Três documentos | Estados PASS/FAIL/BLOCKED/NOT TESTED/NOT APPLICABLE | Relatórios e matriz de pendências |
| Não alterar configuração global sem pedido | Toolkit §3/5 | Alterações limitadas ao workspace | Regras globais intactas — PASS |
| Toolkit e MCPs opcionais | Toolkit §4 | Não instalar ferramentas redundantes; usar ferramentas disponíveis | Instalação global/toolkit — NOT APPLICABLE |

Conflitos resolvidos: o relatório institucional anterior não autorizava comércio; o pedido atual autoriza implementação local, mantendo publicação e cobrança real bloqueadas. A preservação visual mantém a navegação Liquid Glass. O cursor legado possui comportamento explicitamente protegido pela regressão e foi mantido pela instrução atual de preservar funcionalidades e priorizar compatibilidade em conflitos. Ele não foi introduzido no painel. Reavaliar sua remoção somente com uma mudança de experiência aprovada pelo responsável. A rolagem automática foi retirada para devolver controle ao visitante e corrigir carregamento, mantendo a navegação pelas seções. A implementação comercial não altera documentos jurídicos dos aplicativos nem cria condições comerciais presumidas.
