"use client";

import React from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { useCompany } from "../context/public-site";
import { useSitePreferences } from "../context/site-preferences";
import { getRedesignCopy, redesignImages } from "../data/redesignCopy";
import { SplitWords } from "../components/redesign/SplitWords";
import { SectionVideo } from "../components/redesign/SectionVideo";

// Fechamento: vídeo com projetos reais, com chamada final.
export function Closing() {
  const { language } = useSitePreferences();
  const copy = getRedesignCopy(language).closing;
  const company = useCompany();
  const whatsappHref = `https://wa.me/${company.commercialWhatsAppNumber}${company.whatsappMessage ? `?text=${encodeURIComponent(company.whatsappMessage)}` : ""}`;

  return (
    <section className="rd-closing" aria-labelledby="closing-title">
      <Image src={redesignImages.heroLight} alt="" fill sizes="100vw" className="rd-closing-bg" />
      <div className="rd-closing-shade" aria-hidden="true" />
      <div className="rd-container rd-closing-grid">
        <figure className="rd-photo rd-photo-video rd-closing-video" data-reveal="image">
          <SectionVideo name="final" />
        </figure>
        <div className="rd-closing-copy">
          <h2 id="closing-title" className="rd-title rd-on-photo" data-reveal="words" aria-label={copy.title}>
            <SplitWords text={copy.title} />
          </h2>
          <p className="rd-lead rd-on-photo" data-reveal="up">{copy.text}</p>
          <div className="rd-actions">
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="rd-button rd-button-primary">
              {copy.cta} <ArrowUpRight size={18} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
