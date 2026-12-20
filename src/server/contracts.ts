import { z } from 'zod';
import { translations } from '../data/translations';
import { astockPageCopy } from '../data/astockPageCopy';
import { axisClipesPageCopy } from '../data/axisClipesPageCopy';

const text = (max = 2000) => z.string().max(max).refine(v=>!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v),'Texto contém caracteres inválidos.');
export const localized = z.object({'pt-BR':text(12000),en:text(12000)}).strict();
export const safeUrl = z.string().max(2048).refine(value=>{
  if(!value) return true;
  if(/^\/(?!\/)[a-zA-Z0-9/_?=.%#&-]*$/.test(value) && !value.includes('..')) return true;
  try { const url=new URL(value); return url.protocol==='https:' && !url.username && !url.password; } catch { return false; }
},'Use endereço local ou HTTPS válido.');
export const productSchema = z.object({
  name:text(120).min(1),slug:z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(100),
  description:localized,fullDescription:localized,category:localized,
  image:safeUrl,logo:safeUrl,icon:safeUrl,href:safeUrl,
  features:z.array(text(500)).max(50),gallery:z.array(z.object({src:safeUrl,alt:text(300)}).strict()).max(30),
  videos:z.array(safeUrl).max(10),requirements:text(4000),recommendedRequirements:text(4000),
  platforms:z.array(text(80)).max(10),version:text(80),changelog:text(12000),demoUrl:safeUrl,documentationUrl:safeUrl,
  price:z.number().int().min(0).max(100000000),salePrice:z.number().int().min(0).max(100000000).nullable(),
  mode:z.enum(['free','paid','demo','beta','development','inquiry']),available:z.boolean(),
  developmentStatus:text(100),seoTitle:text(160),seoDescription:text(320),buttonLabel:text(100),
  buttonAction:z.enum(['details','checkout','demo','contact','download']),
  providers:z.array(z.enum(['stripe','mercadopago'])).max(2),
  imagesByTheme:z.record(z.string(),z.array(z.object({src:safeUrl,alt:text(500).optional()}).passthrough())).optional(),
  transitionName:text(100).optional(),billing:z.literal('one_time').default('one_time')
}).strict().superRefine((v,ctx)=>{
  if(v.salePrice!==null && (v.salePrice>v.price || v.salePrice<=0)) ctx.addIssue({code:'custom',path:['salePrice'],message:'Preço promocional deve ser positivo e menor que o preço.'});
  if(v.mode==='paid' && v.price<=0) ctx.addIssue({code:'custom',path:['price'],message:'Produto pago precisa de preço positivo.'});
});
export type ProductData = z.infer<typeof productSchema>;
export const contactsSchema=z.object({
  commercialWhatsAppNumber:z.string().regex(/^\d{10,15}$/),whatsappMessage:text(1000),phone:text(50),
  commercialEmail:z.email().max(254),supportEmail:z.email().max(254),privacyEmail:z.email().max(254),
  socials:z.array(z.object({name:text(60).min(1),url:safeUrl,active:z.boolean()}).strict()).max(20)
}).strict();
export const providerSettingsSchema=z.object({
  defaultProvider:z.enum(['stripe','mercadopago']),
  stripe:z.object({enabled:z.boolean(),methods:z.array(z.enum(['card','pix','boleto'])).max(3)}).strict(),
  mercadopago:z.object({enabled:z.boolean(),excludedTypes:z.array(z.enum(['credit_card','debit_card','ticket','bank_transfer','account_money'])).max(5),installments:z.number().int().min(1).max(12)}).strict()
}).strict();
// Rich HTML is intentionally absent. React renders every CMS value as plain text.
function matchesShape(value:unknown,model:unknown):boolean {
  if(typeof model==='string')return typeof value==='string'&&value.length<=20000;
  if(Array.isArray(model))return Array.isArray(value)&&value.length===model.length&&model.every((child,index)=>matchesShape(value[index],child));
  if(model&&typeof model==='object')return Boolean(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===Object.keys(model).length&&Object.entries(model).every(([key,child])=>Object.hasOwn(value,key)&&matchesShape((value as Record<string,unknown>)[key],child)));
  return value===model;
}
export const contentSchema=z.object({translations:z.unknown().refine(v=>matchesShape(v,translations),'Preserve a estrutura dos textos.'),
  productPages:z.unknown().refine(v=>matchesShape(v,{astock:astockPageCopy,axisclipes:axisClipesPageCopy}),'Preserve a estrutura das páginas.'),
  banner:text(1000),bannerUrl:safeUrl,bannerImage:safeUrl.default(''),bannerAlt:text(300).default(''),bannerVideo:safeUrl.default(''),faqs:z.array(z.object({question:text(300),answer:text(4000)}).strict()).max(50),supportNotice:text(2000),seoTitle:text(160),seoDescription:text(320)}).strict();
export const defaultProviders={defaultProvider:'stripe' as const,stripe:{enabled:false,methods:[]},mercadopago:{enabled:false,excludedTypes:[],installments:1}};
