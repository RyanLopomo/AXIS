import { notFound } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { query, databaseConfigured } from '../../../src/server/db';
import { providerSettings } from '../../../src/server/catalog';
import { paymentConfiguration } from '../../../src/server/providers';
import { deliveryConfigured } from '../../../src/server/orders';
import { publicImageSource } from '../../../src/config/mediaVariants';
import { SiteContentShell } from '../../../src/components/layout/SiteContentShell';
import { PurchaseForm } from '../../../src/components/commerce/PurchaseForm';
import type { ProductData } from '../../../src/server/contracts';
import { cookies } from 'next/headers';
import { activeDiscount, customerCookie, customerFromSession } from '../../../src/server/customers';
import { discountedAmount } from '../../../src/server/discounts';
import '../../../src/commerce.css';

export async function generateMetadata({params}:{params:Promise<{slug:string}>}){
  const slug=(await params).slug;if(!databaseConfigured())return {};
  const row=(await query('SELECT published_data FROM products WHERE slug=$1 AND published_data IS NOT NULL AND archived_at IS NULL',[slug])).rows[0];
  return row?{title:row.published_data.seoTitle||row.published_data.name,description:row.published_data.seoDescription,icons:row.published_data.icon?{icon:row.published_data.icon}:undefined}:{};
}
export default async function ProductPage({params}:{params:Promise<{slug:string}>}){
  if(!databaseConfigured())notFound();const slug=(await params).slug;
  const row=(await query('SELECT id,published_data FROM products WHERE slug=$1 AND published_data IS NOT NULL AND archived_at IS NULL',[slug])).rows[0];
  if(!row)notFound();const data=row.published_data as ProductData;const settings=await providerSettings();
  const providers=(['stripe','mercadopago'] as const).filter(provider=>settings[provider].enabled&&paymentConfiguration(provider).ready&&data.providers.includes(provider));
  const releaseAvailable=Boolean((await query('SELECT 1 FROM product_versions WHERE product_id=$1 AND available=true LIMIT 1',[row.id])).rowCount);
  const canPurchase=data.mode==='paid'&&data.available&&releaseAvailable&&deliveryConfigured()&&process.env.COMMERCE_LEGAL_APPROVED==='true';
  // Prévia do desconto do minijogo; o valor final é recalculado no servidor ao criar o pedido.
  const account=canPurchase?await customerFromSession((await cookies()).get(customerCookie)?.value):null;
  const prize=account?await activeDiscount(account.id):null;
  const price=data.salePrice??data.price;
  let discount=null;
  if(prize){try{discount={label:prize.label,percent:prize.percent,amount:discountedAmount(price,prize.percent).amount,expiresAt:prize.expiresAt,email:account!.email};}catch{discount=null;}}
  return <SiteContentShell><article className="commerce-page"><p className="commerce-eyebrow">AXIS / {data.category['pt-BR']}</p><h1>{data.name}</h1><p className="commerce-lead">{data.description['pt-BR']}</p>
    {data.image&&<Image src={publicImageSource(data.image)} alt={data.name} width={1100} height={620} unoptimized className="commerce-cover"/>}
    <p className="commerce-text">{data.fullDescription['pt-BR']}</p>{data.features.length>0&&<section><h2>Funcionalidades</h2><ul>{data.features.filter(Boolean).map((feature,index)=><li key={index}>{feature}</li>)}</ul></section>}
    <div className="commerce-gallery">{data.gallery.map((image,index)=><figure key={index}><Image src={image.src} alt={image.alt} width={900} height={560} unoptimized/><figcaption>{image.alt}</figcaption></figure>)}</div>
    {data.videos.map((url,index)=><video key={index} src={url} controls playsInline preload="metadata" aria-label={`Demonstração ${index+1}`}/>)}
    {(data.requirements||data.platforms.length>0)&&<section><h2>Compatibilidade e requisitos</h2><p>{data.platforms.join(', ')}</p><p className="commerce-text">{data.requirements}</p><h3>Recomendados</h3><p className="commerce-text">{data.recommendedRequirements}</p></section>}
    {data.changelog&&<section><h2>Versão {data.version}</h2><p className="commerce-text">{data.changelog}</p></section>}
    <section id="checkout" className="commerce-checkout"><h2>{data.mode==='paid'?'Comprar '+data.name:'Disponibilidade'}</h2>
      {canPurchase?<PurchaseForm productId={row.id} price={price} providers={providers} defaultProvider={settings.defaultProvider} discount={discount}/>:data.mode==='free'&&data.available?<a className="commerce-button" href={`/api/free/${data.slug}`}>{data.buttonLabel||'Baixar gratuitamente'}</a>:<p>{({development:'Em desenvolvimento',beta:'Beta',demo:'Demonstração',inquiry:'Sob consulta',paid:'Compra ainda não disponível',free:'Download em preparação'})[data.mode]}</p>}
      {data.demoUrl&&<a href={data.demoUrl} className="commerce-button">Ver demonstração</a>}{data.documentationUrl&&<a href={data.documentationUrl} className="commerce-button">Documentação</a>}
      <p><Link prefetch={false} href="/recuperar">Recuperar acesso a uma compra</Link></p>
    </section></article></SiteContentShell>;
}
