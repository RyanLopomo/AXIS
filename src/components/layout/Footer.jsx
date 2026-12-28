// Importa o React para permitir JSX.
import React from "react";
import { useCompany, useSiteCopy, ManagedNotices } from "../../context/public-site";
import { useSitePreferences } from "../../context/site-preferences";
import { institutionalData } from "../../config/institutionalData";

// Cria o componente Footer.
export function Footer() {
  const { language } = useSitePreferences();
  const content = useSiteCopy()[language].footer;
  const company = useCompany();

  // Retorna o rodapé do site.
  return (
    // Define a área do rodapé.
    <footer className="ed-footer bg-transparent py-10">
      <ManagedNotices />
      {/* Assinatura editorial: a marca em escala de capa, de ponta a ponta. */}
      <p className="ed-wordmark" aria-hidden="true">AXIS</p>
      {/* Centraliza e distribui o conteúdo. */}
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-6 text-sm text-white/60 md:flex-row md:items-center">
        {/* Agrupa logo e copyright. */}
        <div className="flex items-center gap-3">
          <span className="text-lg font-black tracking-[0.22em] text-white">AXIS</span>

          {/* Mostra o copyright. */}
          <span>© 2026 AXIS. {content.rights}</span>
        </div>

        {company.socials?.filter(social => social.active).map((social, index) => <a key={index} href={social.url} rel="noopener noreferrer">{social.name}</a>)}
        {/* Agrupa os links legais. */}
        <div className="flex flex-wrap gap-x-6">
          {company.phone && <a href={`tel:${company.phone.replace(/[^\d+]/g, "")}`} className="inline-flex min-h-11 items-center transition hover:text-cyan-300">{company.phone}</a>}
          {company.supportEmail && company.supportEmail !== company.privacyEmail && <a href={`mailto:${company.supportEmail}`} className="inline-flex min-h-11 items-center transition hover:text-cyan-300">{language === "en" ? "Support" : "Suporte"}</a>}
          <a href={`mailto:${company.privacyEmail}`} className="inline-flex min-h-11 items-center transition hover:text-cyan-300">{company.privacyEmail}</a>
          <a href={institutionalData.officialWebsite} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center transition hover:text-cyan-300">{language === "en" ? "Official website" : "Site oficial"}</a>
          {/* Página de texto sobre o serviço, fora do menu. */}
          <a href="/criacao-de-sites-em-jundiai" className="inline-flex min-h-11 items-center transition hover:text-cyan-300">{language === "en" ? "Websites in Jundiaí" : "Criação de sites em Jundiaí"}</a>
          {/* Link de política de privacidade. */}
          <a href="/privacidade" className="inline-flex min-h-11 items-center transition hover:text-cyan-300">{content.privacy}</a>

          {/* Link de termos de uso. */}
          <a href="/termos" className="inline-flex min-h-11 items-center transition hover:text-cyan-300">{content.terms}</a>
        </div>
      </div>
    </footer>
  );
}

