import Link from "next/link";
import { SiteContentShell } from "../src/components/layout/SiteContentShell";

export const metadata = { title: "Página não encontrada | AXIS" };

export default function NotFound() {
  return (
    <SiteContentShell>
      <article className="commerce-page">
        <p className="commerce-eyebrow">Erro 404</p>
        <h1>Página não encontrada</h1>
        <p className="commerce-lead">O endereço pode ter mudado ou sido digitado errado.</p>
        <p>
          <Link prefetch={false} href="/" className="commerce-button">Ir para a página inicial</Link>
          <Link prefetch={false} href="/#portfolio" className="commerce-button">Ver projetos</Link>
        </p>
      </article>
    </SiteContentShell>
  );
}
