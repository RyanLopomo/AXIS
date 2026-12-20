'use client';
import { createContext, useContext, type ReactNode } from 'react';
import Image from 'next/image';
import { institutionalData } from '../config/institutionalData';
import { translations } from '../data/translations';
import { astockPageCopy } from '../data/astockPageCopy';
import { axisClipesPageCopy } from '../data/axisClipesPageCopy';
import type { ProductData } from '../server/contracts';
import type { SoftwareScreenshot } from '../data/softwareScreenshots';

type Content={translations?:typeof translations;productPages?:{astock:typeof astockPageCopy;axisclipes:typeof axisClipesPageCopy};banner?:string;bannerUrl?:string;bannerImage?:string;bannerAlt?:string;bannerVideo?:string;faqs?:{question:string;answer:string}[];supportNotice?:string;seoTitle?:string;seoDescription?:string};
export type PublicState={products:{id:string;data:ProductData}[];settings:{content?:Content;contacts?:{commercialWhatsAppNumber:string;whatsappMessage:string;phone:string;commercialEmail:string;supportEmail:string;privacyEmail:string;socials:{name:string;url:string;active:boolean}[]}}}|null;
const PublicSiteContext=createContext<PublicState>(null);
export function PublicSiteProvider({state,children}:{state:PublicState;children:ReactNode}) {return <PublicSiteContext.Provider value={state}>{children}</PublicSiteContext.Provider>;}
export const usePublicSite=()=>useContext(PublicSiteContext);
export function useManagedProduct(slug:string){return usePublicSite()?.products.find(row=>row.data.slug===slug);}
export function useManagedScreenshots(slug:string,fallback:SoftwareScreenshot[]){
  const product=useManagedProduct(slug);
  return product?.data.gallery.length?product.data.gallery.map(image=>({src:image.src,width:1200,height:900,title:{'pt-BR':image.alt,en:image.alt},alt:{'pt-BR':image.alt,en:image.alt}})):fallback;
}
export function ManagedProductAction({slug}:{slug:string}){
  const product=useManagedProduct(slug);const company=useCompany();if(!product)return null;const data=product.data;
  const href=data.buttonAction==='contact'?`https://wa.me/${company.commercialWhatsAppNumber}`:data.buttonAction==='demo'?data.demoUrl:
    data.buttonAction==='download'&&data.mode==='free'&&data.available?`/api/free/${slug}`:data.available&&data.mode==='paid'?`/produtos/${slug}#checkout`:'';
  return href?<aside className="managed-notice"><a className="commerce-button" href={href}>{data.buttonLabel||'Conhecer produto'}</a></aside>:null;
}
export function useSiteCopy(){return usePublicSite()?.settings.content?.translations||translations;}
export function useCompany(){const state=usePublicSite();return {...institutionalData,...state?.settings.contacts};}
export function useProductCopy(slug:'astock'|'axisclipes') {return usePublicSite()?.settings.content?.productPages?.[slug]||(slug==='astock'?astockPageCopy:axisClipesPageCopy);}
export function ManagedNotices({area='footer'}:{area?:'banner'|'footer'}){const content=usePublicSite()?.settings.content;return <>
  {area==='banner'&&(content?.banner||content?.bannerImage||content?.bannerVideo)&&<aside className="managed-notice">{content.bannerUrl?<a href={content.bannerUrl}>{content.banner}</a>:content.banner}{content.bannerImage&&<Image src={content.bannerImage} alt={content.bannerAlt||''} width={1200} height={450} unoptimized style={{width:'100%',height:'auto'}}/>}{content.bannerVideo&&<video src={content.bannerVideo} controls playsInline preload="metadata" aria-label={content.bannerAlt||'Vídeo institucional'} style={{width:'100%'}}/>}</aside>}
  {area==='footer'&&!!content?.faqs?.length&&<section className="managed-notice" aria-label="Perguntas frequentes"><h2>Perguntas frequentes</h2>{content.faqs.map((faq,index)=><details key={index}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</section>}
  {area==='footer'&&content?.supportNotice&&<aside className="managed-notice">{content.supportNotice}</aside>}
</>;}
