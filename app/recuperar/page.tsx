import { SiteContentShell } from '../../src/components/layout/SiteContentShell';
import { RecoveryForm } from '../../src/components/commerce/RecoveryForm';
import '../../src/commerce.css';
export const metadata={title:'Recuperar compra | AXIS',robots:{index:false,follow:false}};
export default function Page(){return <SiteContentShell><article className="commerce-page"><h1>Recuperar acesso à compra</h1><RecoveryForm/></article></SiteContentShell>;}
