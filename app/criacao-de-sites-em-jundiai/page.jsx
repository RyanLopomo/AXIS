import Link from "next/link";
import { JsonLd, breadcrumbData } from "../../src/components/JsonLd";
import { institutionalData } from "../../src/config/institutionalData";
import { absoluteSiteUrl, pageMetadata } from "../../src/config/siteMetadata";
import { portfolioItems } from "../../src/data/portfolio";

// Página só de texto, para quem pesquisa o serviço no Google e em buscas com IA.
// Fica fora do menu, com link no rodapé. Precisa continuar visível para qualquer
// pessoa: mostrar conteúdo só a buscadores é punido pelo Google (cloaking).
// Só entram aqui fatos que o site já publica; preço e prazo ficam na proposta.
const PATH = "/criacao-de-sites-em-jundiai";
const NAME = "Criação de sites em Jundiaí";
const DESCRIPTION = "Web designer em Jundiaí: a AXIS cria sites para empresas, com contato pelo WhatsApp, rápidos no celular e preparados para aparecer no Google. Orçamento grátis.";

export const metadata = pageMetadata({ title: `${NAME} | Web designer | AXIS`, description: DESCRIPTION, path: PATH });

const questions = [
  ["Quanto custa criar um site em Jundiaí?", "Depende do que o site precisa ter. O orçamento é gratuito, e o valor vem fechado na proposta, antes de o trabalho começar."],
  ["Quanto tempo leva?", "O prazo também vem na proposta, porque muda conforme o tamanho do site. Você acompanha cada etapa até a entrega."],
  ["O site funciona no celular?", "Sim. Todo site é feito para abrir bem no celular, no tablet e no computador."],
  ["O site vai aparecer no Google?", "O site sai preparado para isso: textos claros, páginas rápidas e dados que os buscadores conseguem ler. A posição depende do Google e da concorrência, então ninguém pode garantir o primeiro lugar."],
  ["Vocês também fazem sistemas e aplicativos?", "Sim. Além de sites, a AXIS cria sistemas para organizar a empresa, aplicativos sob medida e soluções com inteligência artificial."],
];

export default function WebsitesInJundiai() {
  const home = absoluteSiteUrl("/");
  const projects = portfolioItems.filter((item) => ["CrisOn Imóveis", "Pizza Fire"].includes(item.title));
  const link = "underline underline-offset-4";
  const heading = "mt-10 text-2xl font-semibold";
  const text = "mt-3 leading-7";

  return (
    <main className="min-h-screen bg-[var(--axis-bg)] text-[var(--axis-fg)]">
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Service",
            name: NAME,
            serviceType: "Criação de sites",
            description: DESCRIPTION,
            url: absoluteSiteUrl(PATH),
            areaServed: { "@type": "City", name: "Jundiaí" },
            provider: home ? { "@type": "ProfessionalService", "@id": `${home}#organization`, name: "AXIS", url: home } : undefined,
          },
          breadcrumbData(NAME, PATH),
        ],
      }} />
      <article className="mx-auto max-w-2xl px-5 py-10">
        <p><Link prefetch={false} href="/" className={`${link} inline-flex min-h-11 items-center`}>AXIS: página inicial</Link></p>

        <h1 className="mt-6 text-4xl font-bold leading-tight">{NAME}</h1>
        <p className={text}>A AXIS (Engineraxis) é uma empresa de tecnologia de Jundiaí, SP. Criamos sites para empresas de Jundiaí e região que querem ser encontradas na internet e receber mais contatos de clientes.</p>
        <p className={text}>Se você procura um web designer em Jundiaí, aqui a mesma empresa cuida do visual e da programação.</p>

        <h2 className={heading}>O que o seu site faz pela empresa</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6 leading-7">
          <li>Explica o que você faz em poucos segundos.</li>
          <li>Leva o visitante a chamar no WhatsApp, pedir orçamento ou comprar.</li>
          <li>Abre rápido no celular.</li>
          <li>Sai preparado para aparecer no Google.</li>
        </ul>

        <h2 className={heading}>Sites que já criamos</h2>
        {projects.map((project) => (
          <section key={project.title}>
            <h3 className="mt-5 text-lg font-semibold">{project.title}: {project.category["pt-BR"].toLowerCase()}</h3>
            <p className={text}>{project.fullDescription["pt-BR"]}</p>
            <p><a href={project.href} className={`${link} inline-flex min-h-11 items-center`}>Ver o site {project.title}</a></p>
          </section>
        ))}

        <h2 className={heading}>Como funciona</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-6 leading-7">
          <li>Conversamos sobre a sua empresa e o que o site precisa resolver.</li>
          <li>Você recebe uma proposta com o que será feito, em quanto tempo e por quanto.</li>
          <li>O trabalho só começa quando você aprovar.</li>
          <li>Você acompanha cada etapa até a entrega, e seguimos por perto para os ajustes.</li>
        </ol>

        <h2 className={heading}>Perguntas frequentes</h2>
        {questions.map(([question, answer]) => (
          <section key={question}>
            <h3 className="mt-5 text-lg font-semibold">{question}</h3>
            <p className={text}>{answer}</p>
          </section>
        ))}

        <h2 className={heading}>Peça um orçamento</h2>
        <p className={text}>O orçamento é gratuito e sem compromisso.</p>
        <p className="flex flex-wrap gap-x-6">
          <a href={`https://wa.me/${institutionalData.commercialWhatsAppNumber}`} className={`${link} inline-flex min-h-11 items-center`}>Falar com a AXIS no WhatsApp</a>
          <Link prefetch={false} href="/#contato" className={`${link} inline-flex min-h-11 items-center`}>Pedir pelo formulário do site</Link>
        </p>
      </article>
    </main>
  );
}
