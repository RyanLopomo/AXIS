"use client";

import React from "react";
import Image from "next/image";
import { ArrowUpRight, MessageSquareQuote, Star } from "lucide-react";
import { useCompany } from "../context/public-site";
import { useSitePreferences } from "../context/site-preferences";
import { SplitWords } from "../components/redesign/SplitWords";
import { getRedesignCopy, sampleTestimonials, testimonials } from "../data/redesignCopy";

// Feedbacks em zigue-zague (layout do Canva): foto, faixa com projeto, texto e nota.
// Só aparecem depoimentos reais de `testimonials`. Sem nenhum, a seção inteira
// fica oculta (decisão do proprietário em 14/12/2026). Os exemplos de
// `sampleTestimonials` continuam no código para visualizar o layout.
export function Testimonials() {
  const { language } = useSitePreferences();
  const copy = getRedesignCopy(language).testimonials;
  const whatsappNumber = useCompany().commercialWhatsAppNumber;
  const showSamples = false;
  const items = testimonials.length ? testimonials : showSamples ? sampleTestimonials : [];
  const feedbackHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(copy.feedbackMessage)}`;

  if (!items.length) return null;

  return (
    <section id="feedbacks" className="rd-section" aria-labelledby="testimonials-title">
      <div className="rd-container">
        <p className="rd-eyebrow" data-reveal="up">{copy.eyebrow}</p>
        <h2 id="testimonials-title" className="rd-title" data-reveal="words" aria-label={copy.title}>
          <SplitWords text={copy.title} />
        </h2>

        {items.length ? (
          <div className="rd-testimonials" data-stagger>
            {items.map((item, index) => (
              <article key={`${item.name}-${index}`} className={`rd-testimonial rd-glow-card ${index % 2 ? "is-reverse" : ""}`}>
                <div className="rd-testimonial-photo">
                  {item.image ? (
                    <Image src={item.image} alt="" fill sizes="(max-width: 699px) 90vw, 16rem" />
                  ) : (
                    <span className="rd-testimonial-initials" aria-hidden="true">{initials(item.name)}</span>
                  )}
                </div>
                <div className="rd-testimonial-body">
                  <p className="rd-testimonial-project">
                    {item.project}
                    {showSamples && <span className="rd-sample-flag">{copy.sampleFlag}</span>}
                  </p>
                  <blockquote>{item.text[language] || item.text["pt-BR"]}</blockquote>
                  <p className="rd-testimonial-author">
                    <strong>{item.name}</strong>
                    {item.role && <span>{item.role[language] || item.role["pt-BR"]}</span>}
                  </p>
                  <p className="rd-rating" aria-label={`${item.rating}/5`}>
                    <strong>{item.rating.toFixed(1)}</strong>
                    {Array.from({ length: 5 }, (_, star) => (
                      <Star key={star} size={16} aria-hidden="true" fill={star < item.rating ? "currentColor" : "none"} />
                    ))}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rd-testimonial-empty">
            <MessageSquareQuote size={28} aria-hidden="true" />
            <p>{copy.empty}</p>
          </div>
        )}

        <div className="rd-actions">
          <a href={feedbackHref} target="_blank" rel="noopener noreferrer" className="rd-button rd-button-primary">
            {copy.cta} <ArrowUpRight size={18} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}
