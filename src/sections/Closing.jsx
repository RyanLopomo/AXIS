"use client";

import React from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { useCompany } from "../context/public-site";
import { useSitePreferences } from "../context/site-preferences";
import { getRedesignCopy, redesignImages } from "../data/redesignCopy";
import { SplitWords } from "../components/redesign/SplitWords";

// Fechamento: colagem de 3 imagens sobre fundo desfocado, com chamada final.
export function Closing() {
  const { language } = useSitePreferences();
  const copy = getRedesignCopy(language).closing;
  const company = useCompany();
  const whatsappHref = `https://wa.me/${company.commercialWhatsAppNumber}${company.whatsappMessage ? `?text=${encodeURIComponent(company.whatsappMessage)}` : ""}`;
  const images = redesignImages.collage.slice(0, 3);

  return (
    <section className="rd-closing" aria-labelledby="closing-title">
      <Image src={redesignImages.heroLight} alt="" fill sizes="100vw" className="rd-closing-bg" />
      <div className="rd-closing-shade" aria-hidden="true" />
      <div className="rd-container rd-closing-grid">
        <div className="rd-closing-collage" aria-hidden="true">
          {images.map((image, index) => (
            <figure key={image.src} className={`rd-closing-item rd-closing-item-${index + 1}`} data-reveal="image" style={{ "--rd-delay": index * 140 }}>
              <Image src={image.src} alt="" fill sizes="(max-width: 899px) 40vw, 22vw" />
            </figure>
          ))}
        </div>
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
