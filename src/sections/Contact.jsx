// Importa o React e os hooks para controlar as etapas e os campos do formulário.
import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";

// Importa os ícones usados na seção.
import { ArrowLeft, ArrowRight, Check, Gift, Mail, MessageCircle } from "lucide-react";

import { useSiteCopy, useCompany } from "../context/public-site";
import { useSitePreferences } from "../context/site-preferences";
import { getRedesignCopy, leadFunnel } from "../data/redesignCopy";
import { SplitWords } from "../components/redesign/SplitWords";
import { burstConfetti } from "../components/redesign/confetti";
import { useDeleteGhost } from "../components/redesign/useDeleteGhost";

// Contato em 2 etapas curtas, para tomar menos de um minuto do cliente:
//  1. Ele toca no que quer criar (um toque já avança).
//  2. Informa o nome e, se quiser, marca o que atrapalha hoje. O WhatsApp da AXIS abre
//     com a mensagem pronta para ele revisar. O site não guarda nenhum dado. O número
//     do cliente não é pedido: ele já chega junto com a mensagem.
// Depois vem a recompensa, que leva ao minigame (link em `leadFunnel.minigameUrl`).
// Campo com erro balança; cada troca de etapa desliza com desfoque e leva o foco ao título.
const FORM_STEPS = 2;
const REWARD_STEP = 3;

function shakeElement(element) {
  if (!element?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.animate(
    [
      { transform: "translateX(0)" },
      { transform: "translateX(-8px)" },
      { transform: "translateX(8px)" },
      { transform: "translateX(-6px)" },
      { transform: "translateX(6px)" },
      { transform: "translateX(-3px)" },
      { transform: "translateX(0)" },
    ],
    { duration: 420, easing: "cubic-bezier(0.36, 0.07, 0.19, 0.97)" },
  );
}

export function Contact() {
  const { language } = useSitePreferences();
  const company = useCompany();
  const whatsappNumber = company.commercialWhatsAppNumber;
  const whatsappHref = `https://wa.me/${whatsappNumber}${company.whatsappMessage ? `?text=${encodeURIComponent(company.whatsappMessage)}` : ""}`;
  const content = useSiteCopy()[language].contact;
  const copy = getRedesignCopy(language).contact;
  const email = company.commercialEmail || company.privacyEmail;

  // Etapa atual (1, 2 ou recompensa) e direção da última troca (para deslizar do lado certo).
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState("forward");

  // Índice do que a pessoa quer criar (etapa 1) e dos desafios marcados (etapa 2, opcional).
  const [goal, setGoal] = useState(null);
  const [problems, setProblems] = useState([]);

  // Guarda o valor digitado no campo nome.
  const [name, setName] = useState("");

  // Erros por campo e trava contra duplo envio.
  const [errors, setErrors] = useState({});
  const sendingRef = useRef(false);
  const submitRef = useRef(null);
  const headingRef = useRef(null);
  const nameFieldRef = useRef(null);
  const nameRef = useRef(null);
  const movedRef = useRef(false);
  useDeleteGhost(nameRef, step === 2);

  // A cada troca de etapa (não no carregamento), leva o foco ao título da etapa.
  useEffect(() => {
    if (!movedRef.current) return;
    const heading = headingRef.current;
    if (!heading) return;
    heading.focus({ preventScroll: true });
    // No celular as etapas têm alturas diferentes: traz o título de volta se ele saiu da tela.
    const top = heading.getBoundingClientRect().top;
    if (top >= 120 && top <= window.innerHeight * 0.55) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: window.scrollY + top - 160, behavior: reduced ? "auto" : "smooth" });
  }, [step]);

  function goTo(next) {
    movedRef.current = true;
    setDirection(next > step ? "forward" : "back");
    setErrors({});
    setStep(next);
  }

  function chooseGoal(index) {
    setGoal(index);
    goTo(2);
  }

  function toggleProblem(index) {
    setProblems((current) => (current.includes(index) ? current.filter((item) => item !== index) : [...current, index]));
  }

  // Função executada ao pedir o orçamento.
  function handleSendBriefing(event) {
    event.preventDefault();
    if (sendingRef.current) return;

    if (name.trim().length < 2) {
      setErrors({ name: copy.errors.name });
      shakeElement(nameFieldRef.current);
      nameRef.current?.focus();
      return;
    }

    // Monta a mensagem que será enviada para o WhatsApp.
    const lines = [`${copy.goalLabel}: ${copy.goals[goal]?.label || content.notInformed}`];
    if (problems.length) lines.push(`${copy.problemsLabel}: ${problems.map((index) => copy.problems[index]).join(", ")}`);
    lines.push(`${content.fields.name}: ${name.trim()}`);
    const briefingMessage = `${content.briefingIntro}\n\n${lines.join("\n")}`;

    // Codifica a mensagem para funcionar corretamente dentro da URL.
    const encodedMessage = encodeURIComponent(briefingMessage);

    // Monta o link final do WhatsApp.
    const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodedMessage}`;

    // Abre o WhatsApp em uma nova aba.
    window.open(whatsappUrl, "_blank", "noopener,noreferrer");

    // Comemora no botão, evita um segundo envio em seguida e mostra a recompensa.
    sendingRef.current = true;
    window.setTimeout(() => { sendingRef.current = false; }, 1500);
    burstConfetti(submitRef.current);
    goTo(REWARD_STEP);
  }

  function restart() {
    setGoal(null);
    setProblems([]);
    setName("");
    goTo(1);
  }

  const minigameUrl = leadFunnel.minigameUrl;
  const minigameExternal = /^https?:/i.test(minigameUrl);

  return (
    <section id="contato" className="rd-section" aria-labelledby="contact-title">
      <div className="rd-container rd-contact">
        <div className="rd-contact-art-column">
          {/* Imagem ilustrativa (IA): mão segurando o celular com o site da AXIS na tela. */}
          <div className="rd-contact-art" aria-hidden="true" data-reveal="image">
            <Image src="/photos/contact-phone.webp" alt="" fill sizes="(max-width: 899px) 80vw, 26rem" />
          </div>

          <div className="rd-direct">
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="rd-button rd-button-glass">
              <MessageCircle size={18} aria-hidden="true" /> WhatsApp
            </a>
            {email && (
              <a href={`mailto:${email}`} className="rd-button rd-button-glass">
                <Mail size={18} aria-hidden="true" /> {email}
              </a>
            )}
          </div>
        </div>

        <div className="rd-contact-form-column">
          <p className="rd-eyebrow ed-rule" data-index="04" data-reveal="up">{copy.eyebrow}</p>
          <h2 id="contact-title" className="rd-title" data-reveal="words" aria-label={copy.title}>
            <SplitWords text={copy.title} />
          </h2>
          <p className="rd-lead" data-reveal="up">{copy.lead}</p>

          {/* Progresso real das etapas de preenchimento; some na recompensa. */}
          {step <= FORM_STEPS && (
            <>
              <div className="rd-steps-progress" aria-hidden="true">
                {Array.from({ length: FORM_STEPS }, (_, index) => (
                  <span key={index} className={index < step ? "is-done" : ""} />
                ))}
              </div>
              <p className="rd-step-label">{copy.stepLabel(step, FORM_STEPS)}</p>
            </>
          )}

          <div key={step} className={`rd-step rd-step-${direction}`}>
            {step === 1 && (
              <div className="rd-step-body">
                <h3 ref={headingRef} tabIndex={-1} className="rd-step-title" id="funnel-goals-title">{copy.goalsTitle}</h3>
                <div className="rd-goal-list" role="group" aria-labelledby="funnel-goals-title">
                  {copy.goals.map((item, index) => (
                    <button
                      key={item.label}
                      type="button"
                      className={`rd-goal rd-press ${goal === index ? "is-selected" : ""}`}
                      onClick={() => chooseGoal(index)}
                    >
                      <span>
                        <strong>{item.label}</strong>
                        <span>{item.hint}</span>
                      </span>
                      <ArrowRight size={18} aria-hidden="true" className="rd-more-arrow" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <form className="rd-step-body" onSubmit={handleSendBriefing} aria-describedby="briefing-privacy" noValidate>
                <h3 ref={headingRef} tabIndex={-1} className="rd-step-title">{copy.contactTitle}</h3>
                <div className="rd-form-fields">
                  <div ref={nameFieldRef} className={`rd-field ${errors.name ? "is-invalid" : ""}`}>
                    <label htmlFor="briefing-name">{copy.nameLabel}</label>
                    <input
                      ref={nameRef}
                      id="briefing-name"
                      type="text"
                      autoComplete="name"
                      maxLength={120}
                      required
                      value={name}
                      aria-invalid={errors.name ? true : undefined}
                      aria-describedby={errors.name ? "briefing-name-error" : undefined}
                      onChange={(event) => { setName(event.target.value); if (errors.name) setErrors((current) => ({ ...current, name: undefined })); }}
                      className="rd-field-control"
                    />
                    {errors.name && <p id="briefing-name-error" className="rd-field-error">{errors.name}</p>}
                  </div>
                </div>

                <p className="rd-optional-title" id="funnel-problems-title">{copy.problemsTitle}</p>
                <div className="rd-problem-grid" role="group" aria-labelledby="funnel-problems-title">
                  {copy.problems.map((problem, index) => {
                    const selected = problems.includes(index);
                    return (
                      <button
                        key={problem}
                        type="button"
                        className={`rd-problem rd-press ${selected ? "is-selected" : ""}`}
                        aria-pressed={selected}
                        onClick={() => toggleProblem(index)}
                      >
                        <span className="rd-problem-check" aria-hidden="true">{selected && <Check size={14} />}</span>
                        {problem}
                      </button>
                    );
                  })}
                </div>

                <div className="rd-form-footer">
                  <div className="rd-form-footer-row">
                    <button type="button" className="rd-button rd-button-glass" onClick={() => goTo(1)}>
                      <ArrowLeft size={18} aria-hidden="true" /> {copy.back}
                    </button>
                    <button ref={submitRef} type="submit" className="rd-apple-button">
                      {copy.submit} <ArrowRight size={18} aria-hidden="true" className="rd-more-arrow" />
                    </button>
                  </div>
                  <p id="briefing-privacy" className="rd-fine-print">
                    {language === "en" ? "Continuing opens WhatsApp and shares the entered text with that service so you can review it before sending. Avoid sensitive data. " : "Ao continuar, você abre o WhatsApp e compartilha o texto preenchido com esse serviço para revisar antes de enviar. Evite dados sensíveis. "}
                    <a href="/privacidade">{language === "en" ? "Website privacy" : "Privacidade no site"}</a>
                    {" · "}
                    <a href="/termos">{copy.termsLabel}</a>
                  </p>
                </div>
              </form>
            )}

            {step === REWARD_STEP && (
              <div className="rd-step-body rd-reward rd-glow-card" role="status">
                <span className="rd-reward-icon" aria-hidden="true"><Gift size={30} /></span>
                <p className="rd-eyebrow">{copy.rewardEyebrow}</p>
                <h3 ref={headingRef} tabIndex={-1} className="rd-step-title rd-reward-title">
                  <span className="rd-glow-text">{copy.rewardTitle}</span>
                </h3>
                <p className="rd-lead">{copy.rewardText}</p>
                {leadFunnel.discountLabel && <p className="rd-reward-prize">{copy.rewardDiscount(leadFunnel.discountLabel)}</p>}
                <div className="rd-form-footer-row">
                  {minigameUrl ? (
                    <a
                      href={minigameUrl}
                      target={minigameExternal ? "_blank" : undefined}
                      rel={minigameExternal ? "noopener noreferrer" : undefined}
                      className="rd-apple-button"
                    >
                      {copy.rewardPlay} <ArrowRight size={18} aria-hidden="true" className="rd-more-arrow" />
                    </a>
                  ) : (
                    <p className="rd-reward-soon">{copy.rewardSoon}</p>
                  )}
                  <button type="button" className="rd-button rd-button-glass" onClick={restart}>
                    {copy.rewardRestart}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
