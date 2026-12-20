"use client";

import React from "react";
import { translations } from "../data/translations";
import { useSiteCopy } from "../context/public-site";
import { useSitePreferences } from "../context/site-preferences";
import { getRedesignCopy, localizePhotos, rotatingPhotos } from "../data/redesignCopy";
import { GlowThread } from "../components/redesign/GlowThread";
import { RotatingPhoto } from "../components/redesign/RotatingPhoto";
import { SplitWords } from "../components/redesign/SplitWords";

// "O que é a AXIS" + "O que propomos": blocos foto/texto espelhados,
// ligados pelo fio luminoso. As fotos trocam sozinhas de tempo em tempo.
export function About() {
  const { language } = useSitePreferences();
  const siteCopy = useSiteCopy()[language].about;
  const copy = getRedesignCopy(language);
  const principles = siteCopy.principles || translations["pt-BR"].about.principles;

  return (
    <div className="rd-story">
      <GlowThread />

      <section id="sobre" className="rd-split" aria-labelledby="about-title">
        <div className="rd-container rd-split-grid">
          <div className="rd-split-copy">
            <p className="rd-eyebrow ed-rule" data-index="01" data-reveal="up">{copy.about.eyebrow}</p>
            <h2 id="about-title" className="rd-title" data-reveal="words" aria-label={copy.about.title}>
              <SplitWords text={copy.about.title} />
            </h2>
            {copy.about.paragraphs.map((paragraph) => (
              <p key={paragraph} className="rd-lead" data-reveal="up">{paragraph}</p>
            ))}
            <ul data-stagger className="rd-chips" aria-label={language === "en" ? "Our principles" : "Nossos princípios"}>
              {principles.map((item) => (
                <li key={item.title} title={item.text}>{item.title}</li>
              ))}
            </ul>
          </div>
          <RotatingPhoto
            images={localizePhotos(rotatingPhotos.about, language)}
            className="rd-photo-tall"
            sizes="(max-width: 899px) 90vw, 40vw"
          />
        </div>
      </section>

      <section id="proposta" className="rd-split rd-split-reverse" aria-labelledby="proposal-title">
        <div className="rd-container rd-split-grid">
          <RotatingPhoto
            images={localizePhotos(rotatingPhotos.proposal, language)}
            className="rd-photo-tall"
            sizes="(max-width: 899px) 90vw, 40vw"
            delay={1700}
          />
          <div className="rd-split-copy">
            <p className="rd-eyebrow ed-rule" data-index="02" data-reveal="up">{copy.proposal.eyebrow}</p>
            <h2 id="proposal-title" className="rd-title" data-reveal="words" aria-label={copy.proposal.title}>
              <SplitWords text={copy.proposal.title} />
            </h2>
            {copy.proposal.paragraphs.map((paragraph) => (
              <p key={paragraph} className="rd-lead" data-reveal="up">{paragraph}</p>
            ))}
            <ul data-stagger className="rd-chips" aria-label={language === "en" ? "How we work" : "Como trabalhamos"}>
              {copy.proposal.chips.map((chip) => (
                <li key={chip}>{chip}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
