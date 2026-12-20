# Pendências e limite da entrega

Status global: **BLOCKED para produção**. PASS local não encerra as validações externas abaixo. Não enviar segredos pelo chat; usar `.env.local` ignorado ou configurações protegidas da Vercel.

| ID | Validação | Estado | Dependência / ação do responsável |
|---|---|---|---|
| P01 | Compra Stripe sandbox real | BLOCKED | Conta, credenciais e webhook de teste |
| P02 | Compra Mercado Pago sandbox real | BLOCKED | Aplicação, comprador/vendedor e credenciais de teste |
| P03 | Assíncronos, disputas e reembolsos sandbox | BLOCKED | Executar nos dois provedores após P01/P02 |
| P04 | Upload e leitura R2 reais | BLOCKED | Bucket privado e credencial restrita |
| P05 | Link R2 expirado e revogação | BLOCKED | Testar resposta do armazenamento após 60s |
| P06 | Instalador real e checksum fim a fim | BLOCKED | Artefato oficial aprovado e bucket |
| P07 | Contrato de licenciamento Astock/Clipes | BLOCKED | Interface existente, ambiente e testes de integração |
| P08 | Emissão, revogação e ativações de licença | BLOCKED | P07; nenhuma licença operacional declarada |
| P09 | Entrega e recuperação por e-mail reais | BLOCKED | Remetente/domínio validado e credencial transacional |
| P10 | PostgreSQL de Preview e produção | BLOCKED | Configurar serviços separados sem contratação automática |
| P11 | Persistência após deploy Vercel | BLOCKED | Preview isolado com P10 |
| P12 | Configuração real do domínio, TLS e headers | NOT TESTED | Inspeção do Preview/produção autorizada |
| P13 | Termos, privacidade, ofertas e reembolso comerciais | BLOCKED | Revisão do responsável antes de ativar comércio |
| P14 | Política de retenção e solicitações LGPD | BLOCKED | Definir prazos e processo; preservar histórico obrigatório |
| P15 | Rotação de AXIS_SECRET e recuperação de desastre | NOT TESTED | Ensaiar recifragem, autorizações e restauração em ambiente isolado |
| P16 | Auditoria completa ASVS nível 2 | NOT TESTED | Checklist requisito por requisito e avaliação independente |
| P17 | INP e p75 de usuários reais | NOT TESTED | Dados de campo; laboratório não substitui campo |
| P18 | Leitor de tela físico | NOT TESTED | NVDA/VoiceOver com operador e plataforma disponível |
| P19 | Android físico | NOT TESTED | Emulação não equivale ao dispositivo |
| P20 | iPhone/iPad físicos | NOT TESTED | Emulação WebKit não equivale ao iOS físico |
| P21 | Safari real no macOS | NOT TESTED | WebKit Windows não equivale a Safari |
| P22 | macOS e Linux reais | NOT TESTED | Execução atual no Windows |
| P23 | CI remoto GitHub | NOT TESTED | Workflow criado localmente; não houve push nem execução remota |
| P24 | Estabilidade da performance da compra e medição no Preview | FAIL | A amostra inicial da compra ficou em 88; repetições e limites estão em PERFORMANCE_REPORT. Cold starts, dados e tráfego representativos da Vercel não foram testados |

São 24 itens externos ou de cobertura adicional explicitamente catalogados; não representam uma contagem de todos os casos possíveis. Itens locais e seus resultados estão no QA_REPORT e em evidence/summary.json. Nenhuma transação real ou aprovação de produção deve ser inferida desta implementação.
