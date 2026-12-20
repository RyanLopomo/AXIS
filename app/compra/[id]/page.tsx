import { OrderStatus } from '../../../src/components/commerce/OrderStatus';
import { SiteContentShell } from '../../../src/components/layout/SiteContentShell';
import '../../../src/commerce.css';
export const metadata={title:'Sua compra | AXIS',robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{id:string}>}){return <SiteContentShell><OrderStatus id={(await params).id}/></SiteContentShell>;}
