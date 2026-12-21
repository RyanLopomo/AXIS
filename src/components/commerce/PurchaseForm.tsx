'use client';
import { useRef, useState } from 'react';
type Provider='stripe'|'mercadopago';
type GameDiscount={label:string;percent:number;amount:number;expiresAt:string;email:string};
const money=(cents:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);
export function PurchaseForm({productId,price,providers,defaultProvider,discount}:{productId:string;price:number;providers:Provider[];defaultProvider:Provider;discount?:GameDiscount|null}){
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');const key=useRef('');
  if(!providers.length)return <p role="status">Pagamentos ainda não disponíveis. Consulte os canais oficiais.</p>;
  return <form onSubmit={async event=>{
    event.preventDefault();if(busy)return;setBusy(true);setError('');const form=new FormData(event.currentTarget);
    try {if(!key.current) {try{key.current=sessionStorage.getItem('axis-checkout-'+productId)||crypto.randomUUID();sessionStorage.setItem('axis-checkout-'+productId,key.current);}catch{key.current=crypto.randomUUID();}}
      const response=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({productId,email:form.get('email'),provider:form.get('provider'),idempotencyKey:key.current}),signal:AbortSignal.timeout(20000)});
      const data=await response.json();if(!response.ok)throw new Error(data.error);
      const destination=new URL(data.url);if(destination.protocol!=='https:'||!['checkout.stripe.com','www.mercadopago.com.br','sandbox.mercadopago.com.br'].includes(destination.hostname))throw new Error('Destino de pagamento inválido.');
      window.location.assign(data.url);
    }catch(error){setError(error instanceof Error?error.message:'Falha na conexão. Consulte sua compra antes de repetir.');setBusy(false);}
  }}>{discount?<div className="commerce-discount" role="status"><p className="commerce-price"><s aria-label={`Preço sem desconto: ${money(price)}`}>{money(price)}</s> {money(discount.amount)}</p><p id="commerce-discount-note">Desconto do minijogo: {discount.label} ({discount.percent}%), válido até {new Date(discount.expiresAt).toLocaleDateString('pt-BR')}. Vale para o e-mail da sua conta: {discount.email}.</p></div>:<p className="commerce-price">{money(price)}</p>}<label>E-mail para receber acesso<input type="email" name="email" autoComplete="email" maxLength={254} required disabled={busy} defaultValue={discount?.email} readOnly={Boolean(discount)} aria-describedby={discount?'commerce-discount-note':undefined}/></label><label>Pagamento<select name="provider" defaultValue={providers.includes(defaultProvider)?defaultProvider:providers[0]} disabled={busy}>{providers.map(provider=><option key={provider} value={provider}>{provider==='stripe'?'Stripe Checkout':'Mercado Pago'}</option>)}</select></label><p>Escolha os métodos disponíveis na página segura do provedor. O valor final será confirmado pelo servidor.</p><p>Ao prosseguir, consulte as condições comerciais e a privacidade publicadas pela AXIS.</p><button disabled={busy} className="commerce-button">{busy?'Preparando pagamento…':'Ir para pagamento seguro'}</button>{error&&<p role="alert">{error}</p>}</form>;
}
