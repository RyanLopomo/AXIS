"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, ArrowUpRight, Barcode, Boxes, ClipboardCheck, FileCode2, History, MessageCircle, PackageCheck, Plus } from "lucide-react";
import { useSitePreferences } from "../../context/site-preferences";
import { useCompany, useManagedProduct, useManagedScreenshots, useProductCopy } from "../../context/public-site";
import { softwareScreenshots } from "../../data/softwareScreenshots";
import { astockRelease, officialDownloadUrl } from "../../data/softwareReleases";
import { astockOffice } from "../../data/astockMedia";
import { ProductSaleEffects } from "./ProductSaleEffects";
import { LazyClawGame } from "../game/LazyClawGame";

// ============================================================================
// PÁGINA DE VENDA DE PRODUTO (formato inspirado em páginas de produto de loja:
// capa com foto e compra à direita, prévia grande, frase de destaque, cartões,
// telas em carrossel, perguntas e barra de compra fixa no rodapé).
// Primeiro produto: ASTOCK. Textos e telas vêm dos mesmos dados da página /astock;
// nada de preço, depoimento ou número inventado: o preço só aparece quando o
// produto estiver publicado como pago no painel.
// Estilos: src/product-sale.css
// ============================================================================

const ICONS = [Boxes, ClipboardCheck, FileCode2, PackageCheck, Barcode, History];

const UI = {
  "pt-BR": {
    category: "Gestão de estoque",
    seeScreens: "Ver as telas",
    talk: "Falar com a AXIS",
    buy: "Comprar",
    previewNote: "Interface real em homologação, com dados de demonstração.",
    screensTitle: ["Cada tela", "de perto"],
    featuresTitle: ["O essencial", "para a rotina do estoque"],
    stepsTitle: ["Do cadastro", "à conferência"],
    benefitsTitle: ["Mais clareza", "em cada operação"],
    downloadTitle: ["Baixe o", "ASTOCK"],
    faqTitle: ["Perguntas", "e respostas"],
    closingTitle: ["Ainda em dúvida?", "Fale com a AXIS"],
    closingText: "Conte como é o seu estoque hoje e dizemos se o ASTOCK atende a sua rotina.",
    previous: "Tela anterior",
    next: "Próxima tela",
    whatsMessage: "Olá, vim pela página do ASTOCK e quero saber mais.",
    closeNotice: "Fechar aviso",
    notices: {
      claimed: (percent) => (percent ? `Desconto de ${percent}% guardado na sua conta. Ele é aplicado na compra.` : "Desconto guardado na sua conta."),
      already: () => "Você entrou. Sua conta já tem um prêmio do minijogo.",
      expired: () => "Você entrou, mas o prazo para resgatar o prêmio terminou.",
      loggedIn: () => "Você entrou com sua conta Google.",
      loginError: () => "Não foi possível entrar com Google. Tente novamente.",
      loginUnavailable: () => "Login com Google ainda não está disponível.",
    },
    faq: [
      ["O ASTOCK emite nota fiscal?", "Não. A importação lê XMLs de NF-e de compra para preparar o recebimento, mas não comprova autenticidade fiscal e não emite notas."],
      ["Quando posso baixar?", null],
      ["Quais são os requisitos?", null],
      ["As telas mostradas são reais?", null],
    ],
  },
  en: {
    category: "Stock management",
    seeScreens: "See the screens",
    talk: "Talk to AXIS",
    buy: "Buy",
    previewNote: "Real interface in validation, with demonstration data.",
    screensTitle: ["Every screen", "up close"],
    featuresTitle: ["The essentials", "for everyday stock work"],
    stepsTitle: ["From registration", "to review"],
    benefitsTitle: ["More clarity", "in every operation"],
    downloadTitle: ["Download", "ASTOCK"],
    faqTitle: ["Questions", "and answers"],
    closingTitle: ["Still unsure?", "Talk to AXIS"],
    closingText: "Tell us how your stock works today and we will say whether ASTOCK fits your routine.",
    previous: "Previous screen",
    next: "Next screen",
    whatsMessage: "Hello, I came from the ASTOCK page and want to know more.",
    closeNotice: "Close notice",
    notices: {
      claimed: (percent) => (percent ? `${percent}% discount saved to your account. It is applied at checkout.` : "Discount saved to your account."),
      already: () => "You are signed in. Your account already has a game prize.",
      expired: () => "You are signed in, but the time to claim the prize has ended.",
      loggedIn: () => "You are signed in with Google.",
      loginError: () => "Could not sign in with Google. Please try again.",
      loginUnavailable: () => "Google sign-in is not available yet.",
    },
    faq: [
      ["Does ASTOCK issue invoices?", "No. The import reads purchase NF-e XML files to prepare goods receipts, but it does not verify fiscal authenticity or issue invoices."],
      ["When can I download it?", null],
      ["What are the requirements?", null],
      ["Are the screens shown real?", null],
    ],
  },
};

function formatPrice(cents, language) {
  if (typeof cents !== "number" || cents <= 0) return null;
  return (cents / 100).toLocaleString(language === "en" ? "en-US" : "pt-BR", { style: "currency", currency: "BRL" });
}

// Letras separadas para o efeito de flutuar; a palavra inteira não quebra no meio.
// Leitores de tela leem só o texto oculto, sem soletrar.
function FloatLine({ text }) {
  return (
    <span className="ps-line">
      <span className="ps-sr">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, w) => (
          <React.Fragment key={`${word}-${w}`}>
            {w > 0 && " "}
            <span className="ps-word">
              {[...word].map((char, c) => <span key={c} className="ps-char">{char}</span>)}
            </span>
          </React.Fragment>
        ))}
      </span>
    </span>
  );
}

// Título em dois tons: primeira linha em destaque, segunda apagada.
function TwoTone({ lines, as: Tag = "h2", id }) {
  return (
    <Tag id={id} className="ps-two-tone">
      <FloatLine text={lines[0]} /> <FloatLine text={lines[1]} />
    </Tag>
  );
}

// Frase grande: as palavras acendem conforme a rolagem passa por ela.
function Statement({ text }) {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      const screen = window.innerHeight;
      const progress = Math.min(1, Math.max(0, (screen * 0.85 - box.top) / (box.height + screen * 0.35)));
      element.style.setProperty("--p", progress.toFixed(3));
    };
    const request = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <p ref={ref} className="ps-statement" style={{ "--n": words.length }}>
      {words.map((word, index) => (
        <span key={`${word}-${index}`} style={{ "--i": index }}>{word} </span>
      ))}
    </p>
  );
}

export function ProductSalePage() {
  const { language, theme } = useSitePreferences();
  const text = useProductCopy("astock")[language];
  const ui = UI[language];
  const company = useCompany();
  const managed = useManagedProduct("astock");
  const screens = useManagedScreenshots("astock", softwareScreenshots.astock);
  const downloadUrl = officialDownloadUrl(astockRelease);
  const [screen, setScreen] = useState(0);
  const railRef = useRef(null);
  const heroRef = useRef(null);
  const closingRef = useRef(null);
  const [barVisible, setBarVisible] = useState(false);
  const [gameOpen, setGameOpen] = useState(false);
  const [notice, setNotice] = useState(null);

  // Volta do login com Google: mostra o resultado do resgate e limpa o endereço.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const login = params.get("login");
    const prize = params.get("premio");
    if (!login && !prize) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    const key = login === "erro" ? "loginError" : login === "indisponivel" ? "loginUnavailable" : prize === "claimed" ? "claimed" : prize === "already" ? "already" : prize === "expired" ? "expired" : "loggedIn";
    fetch("/api/game", { credentials: "same-origin", cache: "no-store" })
      .then((response) => response.json())
      .then((data) => setNotice({ key, percent: data.discount?.percent }))
      .catch(() => setNotice({ key }));
  }, []);

  const whatsapp = `https://wa.me/${company.commercialWhatsAppNumber}?text=${encodeURIComponent(ui.whatsMessage)}`;
  const paid = managed?.data.mode === "paid" && managed.data.available;
  const price = paid ? formatPrice(managed.data.salePrice ?? managed.data.price, language) : null;
  // Botão principal: baixar (se publicado), comprar (se pago no painel) ou ver o estado do download.
  const primary = downloadUrl
    ? { href: downloadUrl, label: text.downloadAction }
    : paid
      ? { href: "/produtos/astock#checkout", label: ui.buy, price }
      : { href: "#download", label: text.preparing };

  // A barra de compra fixa aparece depois que a capa sai da tela e some no fechamento
  // (que já tem o próprio botão), para não cobrir o rodapé.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const hero = heroRef.current?.getBoundingClientRect();
      const closing = closingRef.current?.getBoundingClientRect();
      if (!hero || !closing) return;
      setBarVisible(hero.bottom < 0 && closing.top > window.innerHeight * 0.9);
    };
    const request = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  function scrollRail(direction) {
    const rail = railRef.current;
    if (!rail) return;
    const card = rail.querySelector(".ps-rail-item");
    rail.scrollBy({ left: direction * ((card?.offsetWidth || 600) + 16), behavior: "smooth" });
  }

  const faqAnswers = [ui.faq[0][1], text.downloadIntro, text.requirementsPending, text.screenshots];
  const releaseRows = [
    [text.version, astockRelease.version],
    [text.platform, astockRelease.platform],
    [text.size, astockRelease.fileSize],
    [text.date, astockRelease.releaseDate],
  ];
  const benefitShots = [screens[1], screens[2], screens[5]].map((shot) => shot || screens[0]);

  // "Comprar" abre primeiro o minijogo (jogada grátis); depois segue para a compra.
  const openGame = (event) => {
    if (!paid || downloadUrl) return;
    event.preventDefault();
    setGameOpen(true);
  };
  const continueToCheckout = () => {
    setGameOpen(false);
    window.location.assign(primary.href);
  };

  const primaryButton = (
    <a href={primary.href} className="ps-button ps-button-primary" onClick={openGame}>
      {primary.label}
      {primary.price && <span className="ps-price">{primary.price}</span>}
    </a>
  );

  return (
    <div className="ps-page" data-theme-mode={theme}>
      <ProductSaleEffects language={language} />
      {notice && (
        <div className="ps-notice" role="status">
          <span>{ui.notices[notice.key](notice.percent)}</span>
          <button type="button" className="ps-notice-close" onClick={() => setNotice(null)} aria-label={ui.closeNotice}>×</button>
        </div>
      )}
      {/* Capa: foto de fundo, nome em dois tons à esquerda, compra à direita. */}
      <section id="visao-geral" tabIndex={-1} className="ps-hero" ref={heroRef} aria-labelledby="ps-title">
        <div className="ps-hero-photo-layer" aria-hidden="true">
          <Image src={theme === "light" ? astockOffice.day : astockOffice.night} alt="" fill priority sizes="100vw" className="ps-hero-photo" />
        </div>
        <div className="ps-hero-shade" aria-hidden="true" />
        <div className="ps-wrap ps-hero-row">
          <h1 id="ps-title" className="ps-hero-title">
            <span>{ui.category}</span>
            <span>ASTOCK</span>
          </h1>
          <div className="ps-hero-actions">
            <div className="ps-hero-buttons">
              <a href="#telas" className="ps-button">{ui.seeScreens}</a>
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="ps-button">
                <MessageCircle size={16} aria-hidden="true" /> {ui.talk}
              </a>
              {primaryButton}
            </div>
            <p className="ps-hero-note">{text.subtitle}</p>
          </div>
        </div>
      </section>

      {/* Prévia grande: escolha a tela na lista e veja a interface real. */}
      <section className="ps-wrap ps-preview" aria-label={ui.seeScreens}>
        <div className="ps-preview-panel">
          <div className="ps-preview-tabs" role="tablist" aria-label={ui.seeScreens}>
            {screens.map((shot, index) => (
              <button
                key={shot.src}
                type="button"
                role="tab"
                aria-selected={index === screen}
                className="ps-tab"
                onClick={() => setScreen(index)}
              >
                {shot.title[language]}
              </button>
            ))}
          </div>
          <div className="ps-preview-window" role="tabpanel">
            <div className="ps-window-bar" aria-hidden="true"><i /><i /><i /></div>
            <Image
              key={screens[screen].src}
              src={screens[screen].src}
              alt={screens[screen].alt[language]}
              width={screens[screen].width}
              height={screens[screen].height}
              sizes="(max-width: 899px) 92vw, 70vw"
              className="ps-preview-image"
              // Mesma transição do cartão do portfólio na página inicial.
              style={screen === 0 ? { viewTransitionName: "astock-cover" } : undefined}
            />
          </div>
          <p className="ps-preview-note">{ui.previewNote}</p>
        </div>
      </section>

      <section className="ps-wrap ps-block" aria-label={ui.category}>
        <Statement text={text.intro} />
      </section>

      {/* Funcionalidades: título fixo à esquerda, cartões à direita. */}
      <section id="funcionalidades" tabIndex={-1} className="ps-wrap ps-block ps-split" aria-labelledby="ps-features">
        <div className="ps-split-head"><TwoTone id="ps-features" lines={ui.featuresTitle} /></div>
        <div className="ps-cards ps-cards-2">
          {text.featureItems.map(([title, body], index) => {
            const Icon = ICONS[index % ICONS.length];
            return (
              <article key={title} className="ps-card">
                <Icon size={22} aria-hidden="true" className="ps-card-icon" />
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Telas em carrossel: cartões grandes e arredondados, setas embaixo à esquerda. */}
      <section id="telas" className="ps-block" aria-labelledby="ps-screens">
        <div className="ps-wrap ps-rail-head">
          <TwoTone id="ps-screens" lines={ui.screensTitle} />
        </div>
        <div className="ps-rail" ref={railRef} tabIndex={0} aria-label={ui.screensTitle.join(" ")}>
          {screens.map((shot) => (
            <figure key={shot.src} className="ps-rail-item">
              <div className="ps-rail-media">
                <Image src={shot.src} alt={shot.alt[language]} width={shot.width} height={shot.height} sizes="(max-width: 899px) 88vw, 54rem" />
              </div>
              <figcaption>{shot.title[language]}</figcaption>
            </figure>
          ))}
        </div>
        <div className="ps-wrap ps-rail-controls">
          <button type="button" className="ps-round" onClick={() => scrollRail(-1)} aria-label={ui.previous}><ArrowLeft size={18} /></button>
          <button type="button" className="ps-round" onClick={() => scrollRail(1)} aria-label={ui.next}><ArrowRight size={18} /></button>
        </div>
      </section>

      {/* Como funciona: três passos em cartões. */}
      <section id="como-funciona" tabIndex={-1} className="ps-wrap ps-block ps-split" aria-labelledby="ps-steps">
        <div className="ps-split-head">
          <TwoTone id="ps-steps" lines={ui.stepsTitle} />
          <a href="#telas" className="ps-button ps-button-small">{ui.seeScreens}</a>
        </div>
        <ol className="ps-cards ps-cards-3">
          {text.steps.map(([title, body], index) => (
            <li key={title} className="ps-card ps-step">
              <span className="ps-step-top">
                <span className="ps-step-number">{String(index + 1).padStart(2, "0")}</span>
                <Plus size={16} aria-hidden="true" />
              </span>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Benefícios: cartões com a tela correspondente. */}
      <section className="ps-wrap ps-block ps-split" aria-labelledby="ps-benefits">
        <div className="ps-split-head"><TwoTone id="ps-benefits" lines={ui.benefitsTitle} /></div>
        <div className="ps-cards ps-cards-3 ps-media-cards">
          {text.benefitItems.map(([title, body], index) => (
            <article key={title} className="ps-media-card">
              <div className="ps-media-frame">
                <Image src={benefitShots[index].src} alt="" width={benefitShots[index].width} height={benefitShots[index].height} sizes="(max-width: 899px) 90vw, 30vw" />
              </div>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Download e versão. */}
      <section id="download" tabIndex={-1} className="ps-wrap ps-block ps-split" aria-labelledby="ps-download">
        <div className="ps-split-head">
          <TwoTone id="ps-download" lines={ui.downloadTitle} />
          <p className="ps-muted">{downloadUrl ? text.releaseIntro : text.downloadIntro}</p>
        </div>
        <div className="ps-download">
          <dl className="ps-release">
            {releaseRows.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value || text.pending}</dd></div>
            ))}
          </dl>
          <div className="ps-download-foot">
            <p className="ps-muted"><strong>{text.requirements}.</strong> {text.requirementsPending}</p>
            {downloadUrl || paid
              ? primaryButton
              : <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="ps-button ps-button-primary">{ui.talk} <ArrowUpRight size={16} aria-hidden="true" /></a>}
          </div>
        </div>
      </section>

      {/* Perguntas: só com respostas que já constam nos dados do produto. */}
      <section className="ps-wrap ps-block ps-split" aria-labelledby="ps-faq">
        <div className="ps-split-head"><TwoTone id="ps-faq" lines={ui.faqTitle} /></div>
        <div className="ps-faq">
          {ui.faq.map(([question], index) => (
            <details key={question} className="ps-faq-item" open={index === 0}>
              <summary>{question}<Plus size={18} aria-hidden="true" /></summary>
              <p>{faqAnswers[index]}</p>
            </details>
          ))}
        </div>
      </section>

      <section ref={closingRef} className="ps-wrap ps-block ps-closing" aria-labelledby="ps-closing">
        <TwoTone id="ps-closing" lines={ui.closingTitle} />
        <p className="ps-muted">{ui.closingText}</p>
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="ps-button ps-button-primary">{ui.talk} <ArrowUpRight size={16} aria-hidden="true" /></a>
      </section>

      {/* Barra de compra fixa (aparece depois da capa). */}
      <div className={`ps-bar${barVisible ? " is-visible" : ""}`} aria-hidden={!barVisible}>
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="ps-button" tabIndex={barVisible ? 0 : -1}>{ui.talk}</a>
        <a href={primary.href} className="ps-button ps-button-primary" tabIndex={barVisible ? 0 : -1} onClick={openGame}>
          {primary.label}{primary.price && <span className="ps-price">{primary.price}</span>}
        </a>
      </div>

      <LazyClawGame open={gameOpen} onClose={() => setGameOpen(false)} onContinue={continueToCheckout} language={language} />
    </div>
  );
}
