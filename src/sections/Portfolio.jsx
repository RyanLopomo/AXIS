"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from "framer-motion";
import { portfolioItems } from "../data/portfolio";
import { useSitePreferences } from "../context/site-preferences";
import { usePrefersReducedMotion } from "../components/redesign/usePrefersReducedMotion";
import { expandToRoute } from "../components/redesign/expandToRoute";
import { usePublicSite, useSiteCopy } from "../context/public-site";
import { publicImageSource } from "../config/mediaVariants";
import { fallbackAccents, getRedesignCopy, projectAccents } from "../data/redesignCopy";

// Vitrine transversal (como a colagem do Canva): a seção fica fixa na tela e,
// conforme a rolagem, os projetos percorrem uma diagonal: o próximo espera embaixo
// à esquerda, o atual fica no centro e o anterior sai para cima à direita.
// Ao chegar na seção, os cartões estão num monte bagunçado, como jogados na mesa; os
// primeiros movimentos de rolagem os arremessam, um de cada vez, até a diagonal: cada
// cartão sobe num arco, gira no ar e assenta com uma mola (passa um pouco e volta).
// A rolagem "encaixa" em cada projeto (snap por proximidade) quando o usuário para perto.
// Clicar num cartão expande a imagem até a tela cheia antes de abrir a página do projeto.
// Entre um projeto e outro, a rolagem só inclina levemente os cartões; ao passar da metade
// eles deslizam sozinhos, em curva, até o próximo. Assim nunca param no meio do caminho.
// O fundo (imagem desfocada + cor do projeto) acompanha o projeto em destaque.
// Com "reduzir movimento" ativado, vira uma lista vertical comum.
const START = 0.14;
const END = 0.95;

// Deslize entre projetos: rápido (cerca de meio segundo) e sem passar do ponto.
const GLIDE = { stiffness: 130, damping: 23, mass: 1, restDelta: 0.0005 };
// Quanto o cartão acompanha a rolagem antes de trocar (0 = parado, 1 = preso à rolagem).
const LEAN = 0.16;

export function Portfolio() {
  const { language, theme } = useSitePreferences();
  const content = useSiteCopy()[language].portfolio;
  const copy = getRedesignCopy(language).showcase;
  const state = usePublicSite();
  const router = useRouter();
  const source = state ? state.products.map(({ data }) => ({ ...data, title: data.name, href: data.href || `/produtos/${data.slug}` })) : portfolioItems;
  const projects = source.map((item, index) => normalizeProject(item, index, theme, language));

  const sectionRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });
  const position = useTransform(scrollYProgress, [START, END], [0, Math.max(0, projects.length - 1)], { clamp: true });
  const glideTarget = useTransform(position, (value) => {
    const nearest = Math.round(value);
    return nearest + (value - nearest) * LEAN;
  });
  const glide = useSpring(glideTarget, GLIDE);
  // 0 = cartões empilhados, 1 = cartões na diagonal. A mola suaviza a rolagem e deixa
  // o arremesso passar levemente do ponto antes de assentar.
  const spreadTarget = useTransform(scrollYProgress, [0.01, START - 0.015], [0, 1], { clamp: true });
  const spread = useSpring(spreadTarget, { stiffness: 70, damping: 12, mass: 0.8, restDelta: 0.0005 });

  useMotionValueEvent(position, "change", (value) => {
    const next = Math.min(projects.length - 1, Math.max(0, Math.round(value)));
    setActive((current) => (current === next ? current : next));
  });

  if (!projects.length) {
    return (
      <section id="portfolio" className="rd-section">
        <div className="rd-container"><p className="rd-lead">{content.emptyState}</p></div>
      </section>
    );
  }

  const current = projects[active];
  const heightSvh = projects.length * 90 + 60;
  const travelSvh = heightSvh - 100;

  function openProject(event, project, card) {
    if (!project.internal) return;
    expandToRoute(event, card, project.href, (href) => router.push(href));
  }

  function prefetch(project) {
    if (project.internal) router.prefetch(project.href);
  }

  // O mesmo <section> é usado nos dois modos para não ser recriado quando a preferência é detectada.
  return (
    <section
      id="portfolio"
      ref={sectionRef}
      className={reducedMotion ? "rd-showcase-list" : "rd-showcase"}
      style={reducedMotion ? undefined : { height: `${heightSvh}svh`, "--rd-project-accent": current.accent }}
      aria-label={copy.title}
    >
      {reducedMotion ? (
        projects.map((project) => (
          <div key={project.key} className="rd-showcase-static" style={{ "--rd-project-accent": project.accent }}>
            <ProjectSlide project={project} content={content} />
          </div>
        ))
      ) : (
        <>
          {projects.map((project, index) => {
            const progress = projects.length > 1 ? START + (index / (projects.length - 1)) * (END - START) : 0;
            return <span key={project.key} className="rd-snap-point" style={{ top: `${(progress * travelSvh).toFixed(2)}svh` }} aria-hidden="true" />;
          })}
          <div className="rd-showcase-sticky">
            {projects.map((project, index) => (
              <div key={project.key} className={`rd-showcase-bg ${index === active ? "is-active" : ""}`} aria-hidden="true">
                {project.image && <Image src={project.image} alt="" fill sizes="100vw" unoptimized={project.remote} />}
              </div>
            ))}
            <div className="rd-showcase-tint" aria-hidden="true" />

            <div className="rd-diagonal">
              {projects.map((project, index) => (
                <DiagonalCard
                  key={project.key}
                  project={project}
                  index={index}
                  position={glide}
                  spread={spread}
                  isActive={index === active}
                  content={content}
                  onOpen={openProject}
                  onIntent={prefetch}
                />
              ))}
            </div>

            <div className="rd-showcase-caption" aria-live="polite">
              {/* A chave refaz só os textos, que entram deslizando; o botão permanece (e mantém o foco). */}
              <div key={current.key} className="rd-showcase-text">
                <p className="rd-eyebrow rd-showcase-eyebrow">{current.category}</p>
                <h3 className="rd-showcase-name">{current.title}</h3>
                {current.description && <p className="rd-showcase-description">{current.description}</p>}
              </div>
              <a
                href={current.href}
                target={current.internal ? undefined : "_blank"}
                rel={current.internal ? undefined : "noopener noreferrer"}
                aria-label={`${copy.learnMore}: ${current.title}`}
                className="rd-button rd-button-glass rd-button-project"
                onPointerEnter={() => prefetch(current)}
                onFocus={() => prefetch(current)}
              >
                {copy.learnMore} <ArrowRight size={18} aria-hidden="true" className="rd-more-arrow" />
              </a>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

// Posição de cada cartão na diagonal, conforme a distância até o projeto em destaque.
// distância > 0: projeto ainda por vir (embaixo à esquerda); < 0: já passou (em cima à direita).
// Todas as curvas são contínuas, sem quinas, para o deslize não dar trancos:
// x passa por 34vw e 62vw, y por 20svh e 34svh, escala por 0,52 e 0,35 (vizinho e seguinte).
const smoothstep = (value) => value * value * (3 - 2 * value);

// Valor pseudoaleatório estável por cartão (-1 a 1), para o monte parecer jogado
// sem mudar a cada renderização.
function jitter(index, salt) {
  const value = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}

// Pose no monte: cartões sobrepostos fora de esquadro, cada um com seu giro e deslocamento.
function stackPose(distance, index) {
  const depth = Math.max(0, distance);
  return {
    x: jitter(index, 1) * 3.2 + depth * 0.8,
    y: jitter(index, 2) * 3 - depth * 1.6,
    scale: 0.92 - depth * 0.035,
    rotate: index === 0 ? jitter(index, 3) * 3 : jitter(index, 3) * 11,
    opacity: depth > 3.5 ? 0 : 1,
  };
}

// Giro que o cartão dá no ar durante o arremesso (graus, sentido alternado).
function spinFor(index) {
  return (index % 2 ? 1 : -1) * (9 + Math.abs(jitter(index, 4)) * 9);
}

// Cada cartão sai do monte um pouco depois do anterior.
const THROW_STAGGER = 0.16;

function easeOutCubic(value) {
  return 1 - (1 - value) ** 3;
}

function diagonalPose(distance) {
  const d = Math.max(-2, Math.min(2, distance));
  const far = Math.abs(d);
  // Vale 0 em cada projeto parado e 1 no meio da troca: curva o caminho.
  const between = Math.sin(Math.PI * d) ** 2;
  return {
    x: -82.8 * Math.sin(0.4231 * d),
    y: 37.97 * Math.sin(0.5548 * d) + between * 5,
    scale: 0.35 + 0.65 * Math.exp(-1.341 * d * d),
    rotate: Math.sin(Math.PI * d) * -2.5,
    opacity: far <= 1 ? 1 - 0.1 * smoothstep(far) : 0.9 * (1 - smoothstep(far - 1)),
  };
}

// Arredonda para 3 casas: servidor e navegador formatam decimais longos de jeitos diferentes
// (evita divergência de hidratação no estilo inicial).
function round(value) {
  return Math.round(value * 1000) / 1000;
}

function mix(from, to, amount) {
  return from + (to - from) * amount;
}

function DiagonalCard({ project, index, position, spread, isActive, content, onOpen, onIntent }) {
  const cardRef = useRef(null);
  const pose = useTransform([position, spread], ([value, amount]) => {
    const distance = index - value;
    const stack = stackPose(distance, index);
    const diagonal = diagonalPose(distance);
    // Progresso próprio do cartão, com atraso pelo lugar no monte. Quando a mola passa de 1,
    // todos passam um pouco do ponto e voltam juntos.
    const delay = Math.min(index, 3) * THROW_STAGGER;
    const settled = Math.min(1, Math.max(0, (amount - delay) / (1 - 3 * THROW_STAGGER)));
    const overshoot = Math.max(0, amount - 1) * 1.5;
    const eased = easeOutCubic(settled) + overshoot;
    // Arco do arremesso: sobe e cresce no meio do caminho, e gira no ar.
    const arc = Math.sin(Math.PI * settled);
    return {
      x: mix(stack.x, diagonal.x, eased),
      y: mix(stack.y, diagonal.y, eased) - arc * 7,
      scale: mix(stack.scale, diagonal.scale, eased) * (1 + arc * 0.06),
      rotate: mix(stack.rotate, diagonal.rotate, eased) + arc * spinFor(index),
      opacity: mix(stack.opacity, diagonal.opacity, Math.min(1, eased)),
    };
  });
  // As unidades vêm do CSS: em telas pequenas os vizinhos ficam mais perto, sem cobrir o texto.
  const x = useTransform(pose, (value) => `calc(${round(value.x)} * var(--rd-diagonal-x, 1vw))`);
  const y = useTransform(pose, (value) => `calc(${round(value.y)} * var(--rd-diagonal-y, 1svh))`);
  const scale = useTransform(pose, (value) => round(value.scale));
  const rotate = useTransform(pose, (value) => round(value.rotate));
  const opacity = useTransform(pose, (value) => round(value.opacity));
  const zIndex = useTransform(position, (value) => 10 - Math.round(Math.abs(index - value) * 2));

  return (
    <motion.a
      ref={cardRef}
      href={project.href}
      target={project.internal ? undefined : "_blank"}
      rel={project.internal ? undefined : "noopener noreferrer"}
      className={`rd-diagonal-card ${isActive ? "is-active rd-glow-card" : ""}`}
      style={{ x, y, scale, rotate, opacity, zIndex }}
      tabIndex={isActive ? 0 : -1}
      aria-hidden={!isActive}
      aria-label={`${content.viewProject}: ${project.title}`}
      onClick={(event) => onOpen(event, project, cardRef.current)}
      onPointerEnter={() => onIntent(project)}
      onFocus={() => onIntent(project)}
    >
      {project.image ? (
        <Image src={project.image} unoptimized={project.remote} alt="" fill sizes="(max-width: 899px) 85vw, 52vw" />
      ) : (
        <span className="rd-photo-fallback" aria-hidden="true">{project.title.slice(0, 2)}</span>
      )}
    </motion.a>
  );
}

// Bloco foto + texto usado na lista sem animação.
function ProjectSlide({ project, content }) {
  return (
    <article className="rd-project rd-showcase-grid">
      <figure className="rd-photo rd-photo-wide rd-showcase-photo">
        {project.image ? (
          <Image
            src={project.image}
            unoptimized={project.remote}
            alt={`${content.projectImageAlt}: ${project.title}`}
            fill
            sizes="(max-width: 899px) 90vw, 55vw"
            style={project.transitionName ? { viewTransitionName: project.transitionName } : undefined}
          />
        ) : (
          <span className="rd-photo-fallback" aria-hidden="true">{project.title.slice(0, 2)}</span>
        )}
      </figure>
      <div className="rd-showcase-copy">
        <p className="rd-eyebrow rd-showcase-eyebrow">{project.category}</p>
        <h3 className="rd-title">{project.title}</h3>
        {project.description && <p className="rd-lead">{project.description}</p>}
        <div className="rd-actions">
          <a
            href={project.href}
            target={project.internal ? undefined : "_blank"}
            rel={project.internal ? undefined : "noopener noreferrer"}
            aria-label={`${content.viewProject}: ${project.title}`}
            className="rd-button rd-button-primary rd-button-project"
          >
            {content.viewProject} <ArrowRight size={18} aria-hidden="true" className="rd-more-arrow" />
          </a>
        </div>
      </div>
    </article>
  );
}

function normalizeProject(item, index, theme, language) {
  const originalImage = item.imagesByTheme?.[theme === "dark" ? "dark" : "bright"]?.[0]?.src || item.image;
  const image = originalImage ? publicImageSource(originalImage) : "";
  const keys = [item.title, item.slug, item.href?.replace(/^\//, "")].filter(Boolean).map((value) => String(value).toLowerCase());
  const accent = item.accent || keys.map((key) => projectAccents[key]).find(Boolean) || fallbackAccents[index % fallbackAccents.length];
  return {
    key: item.href || item.title,
    title: item.title,
    href: item.href,
    internal: item.href?.startsWith("/"),
    image,
    remote: image.startsWith("https:") || image.startsWith("/api/media/"),
    transitionName: item.transitionName,
    accent,
    category: item.category?.[language] || item.category?.["pt-BR"] || "",
    description: item.description?.[language] || item.description?.["pt-BR"] || "",
  };
}
