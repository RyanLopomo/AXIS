# Configuração segura de pagamentos

**BLOCKED para sandbox real até configurar contas e credenciais.** Os testes locais usam dados sintéticos e adapters controlados; não substituem compras reais em ambiente sandbox.

## Configuração comum

1. Use banco exclusivo para desenvolvimento, Preview e produção. Configure variáveis pela interface protegida da Vercel ou por arquivo local ignorado.
2. Defina `SITE_URL` com a origem exata do ambiente, sem caminhos. Não use URL de produção para testes.
3. Mantenha `PAYMENT_ENV=sandbox` e `LIVE_PAYMENTS_APPROVED=false`.
4. Após validação das condições comerciais, privacidade, entrega e suporte pelo responsável, use `COMMERCE_LEGAL_APPROVED=true` apenas no ambiente adequado. A variável é uma barreira operacional; não substitui análise jurídica.
5. Cadastre produto pago com preço inteiro em centavos, provedor permitido e versão privada disponível. No painel, ative apenas provedores configurados. Selecione o padrão. Um único provedor pode operar sozinho.

O servidor também exige configuração de armazenamento privado e recuperação por e-mail antes de iniciar compras. A página pública só oferece checkout quando há uma versão disponível. Isso impede ativar cobrança com uma entrega reconhecidamente não configurada.

Não envie chaves pelo chat e nunca use `NEXT_PUBLIC_` para segredos.

## Stripe Checkout

1. Abra a área de testes/sandbox da conta Stripe. Configure `STRIPE_SECRET_KEY`, `STRIPE_ACCOUNT_ID` e `STRIPE_WEBHOOK_SECRET` correspondentes ao mesmo ambiente e conta.
2. Cadastre o endpoint HTTPS `/api/webhooks/stripe`. Para desenvolvimento, um encaminhamento local oficial da Stripe pode ser usado, com seu segredo próprio.
3. Assine os eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.created` e `charge.dispute.closed`.
4. Use “Testar conectividade” no painel. A aplicação consulta a conta autenticada e compara seu identificador.
5. Métodos vazios deixam o Checkout usar os métodos habilitados na conta. Cartão, Pix e boleto somente devem ser selecionados se disponíveis para a conta/moeda. O checkout final é hospedado pela Stripe.
6. Faça compra sandbox iniciada pelo site. Verifique pedido, valor, moeda, webhook, direito único e download. Reenvie o evento; nenhuma entrega adicional deve ocorrer. Teste método assíncrono suportado, recusa, reembolso e disputa de teste.

O SDK valida a assinatura sobre o corpo bruto. A aplicação consulta novamente a sessão e o pagamento. Um redirecionamento de sucesso nunca libera acesso.

## Mercado Pago Checkout Pro

1. Configure uma aplicação Checkout Pro via Preferences API e os usuários/credenciais de teste adequados. Comprador e vendedor de teste devem respeitar as orientações oficiais.
2. Configure `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_COLLECTOR_ID` e `MERCADOPAGO_WEBHOOK_SECRET` no servidor. Confirme o vendedor em `/users/me` pelo SDK/“Testar conectividade”.
3. Cadastre `/api/webhooks/mercadopago`, com notificações de pagamentos. A URL entregue deve conter o identificador assinado `data.id` conforme o provedor.
4. Ative Mercado Pago no painel. Defina exclusões de tipos e máximo de parcelas. A página do provedor decide quais métodos a conta realmente suporta.
5. Inicie compra sandbox pelo site. Use o checkout sandbox retornado pelo SDK. Verifique `external_reference`, metadata, collector, valor, moeda e `live_mode=false`.
6. Teste recusa seguida de nova tentativa da mesma preferência, aprovação assíncrona, notificações repetidas, reembolso e eventual cobrança adicional. O ledger mantém transações remotas distintas, sem duplicar a entrega.

A assinatura é validada por `WebhookSignatureValidator`, incluindo limite temporal. O pagamento é consultado pelo SDK oficial antes de qualquer atualização financeira.

## Reconciliação, reembolsos e falhas

O painel permite reconciliar um pedido. `/api/maintenance` exige `Authorization: Bearer <CRON_SECRET>` e pode ser chamado por agendador do ambiente, com intervalo e custo aprovados pelo proprietário. Nenhum agendamento externo foi ativado nesta execução.

Desde 01/01/2027, a fila de e-mails é processada logo após a resposta da recuperação de acesso, dos webhooks e da reconciliação no painel (`flushOutbox`). O envio imediato não substitui `/api/maintenance`: sem agendamento, um e-mail que falhar só é tentado de novo quando outra dessas rotas for usada. Estado: PASS local, com PostgreSQL 18.7 e respostas simuladas de Mercado Pago e Resend; envio real e webhook real NOT TESTED.

Timeout ao criar checkout deixa tentativa incerta e impede repetição automática. Reembolso exige reautenticação recente, confirmação `REEMBOLSAR`, saldo disponível e chave idempotente. Reembolso incerto continua reservado; verificar no provedor antes de qualquer nova solicitação. Cobranças adicionais são registradas para revisão, sem reembolso automático.

Produção exige nova auditoria, aprovação explícita do proprietário e configuração protegida de `PAYMENT_ENV=live` e `LIVE_PAYMENTS_APPROVED=true`. Nenhuma dessas ações foi executada.

## Referências oficiais consultadas

- [Stripe: fulfillment](https://docs.stripe.com/checkout/fulfillment.md?ui=full-page).
- [Stripe: webhooks](https://docs.stripe.com/webhooks).
- [Mercado Pago: notificações](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/resources/notifications/webhooks).
- [SDK oficial Node.js Mercado Pago](https://github.com/mercadopago/sdk-nodejs).
- [Cloudflare R2 com AWS SDK v3](https://developers.cloudflare.com/r2/examples/aws/aws-sdk-js-v3/).
