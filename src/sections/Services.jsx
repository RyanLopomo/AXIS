import React from "react";
import { ArrowRight, ArrowUpRight, BadgeCheck } from "lucide-react";
import { useCompany, useSiteCopy } from "../context/public-site";
import { useSitePreferences } from "../context/site-preferences";
import { getRedesignCopy, localizePhotos, rotatingPhotos } from "../data/redesignCopy";
import { RotatingPhoto } from "../components/redesign/RotatingPhoto";
import { SplitWords } from "../components/redesign/SplitWords";

// Serviços: lista grande à esquerda e foto vertical à direita (troca sozinha).
// Cada serviço abre o WhatsApp já com o nome do serviço na mensagem.
// Abaixo da lista, a chamada de orçamento gratuito leva ao contato.
export function Services() {
  const { language } = useSitePreferences();
  const content = useSiteCopy()[language].services;
  const copy = getRedesignCopy(language).services;
  const whatsappNumber = useCompany().commercialWhatsAppNumber;

  return (
    <section id="servicos" className="rd-split" aria-labelledby="services-title">
      <div className="rd-container rd-split-grid">
        <div className="rd-split-copy">
          <p className="rd-eyebrow ed-rule" data-index="03" data-reveal="up">{content.eyebrow}</p>
          <h2 id="services-title" className="rd-title" data-reveal="words" aria-label={content.title}>
            <SplitWords text={content.title} />
          </h2>
          <ol className="rd-service-list" data-stagger>
            {content.items.map((service, index) => (
              <li key={service.title}>
                <a
                  href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(copy.message + service.title)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${service.title}: ${copy.cta}`}
                  className="rd-service-link"
                >
                  <span className="rd-service-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h3>{service.title}</h3>
                    <p>{service.text}</p>
                  </div>
                  <ArrowUpRight className="rd-service-arrow" size={22} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ol>
          <a href="#contato" className="rd-free-quote rd-glow-card rd-press" data-reveal="up">
            <BadgeCheck size={22} aria-hidden="true" />
            <span>
              <strong>{copy.freeQuote}</strong>
              <span>{copy.freeQuoteText}</span>
            </span>
            <span className="rd-free-quote-link">
              {copy.freeQuoteLink} <ArrowRight size={16} aria-hidden="true" className="rd-more-arrow" />
            </span>
          </a>
        </div>
        {/* Trilho da foto: termina no meio da lista, então a foto para centralizada ao lado dela. */}
        <div className="rd-photo-track">
          <RotatingPhoto
            images={localizePhotos(rotatingPhotos.services, language)}
            className="rd-photo-tall"
            sizes="(max-width: 899px) 90vw, 40vw"
            delay={900}
          />
        </div>
      </div>
    </section>
  );
}
