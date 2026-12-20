"use client";

import Image from "next/image";
import { useId, useRef, useState, type KeyboardEvent, type MouseEvent, type TouchEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import type { SoftwareScreenshot } from "../data/softwareScreenshots";

type Props = {
  images: SoftwareScreenshot[];
  projectName: string;
  language?: "pt-BR" | "en";
  transitionName?: string;
  priority?: boolean;
  selectedIndex?: number;
  onIndexChange?: (index: number) => void;
  media?: ReactNode;
  mediaCaption?: string;
  thumbnails?: boolean;
  showHint?: boolean;
};

export function SoftwareScreenshotGallery({ images, projectName, language = "pt-BR", transitionName, priority = false, selectedIndex, onIndexChange, media, mediaCaption, thumbnails = true, showHint = true }: Props) {
  const [internalIndex, setInternalIndex] = useState(0);
  const index = selectedIndex ?? internalIndex;
  function setIndex(value: number) { setInternalIndex(value); onIndexChange?.(value); }
  const dialog = useRef<HTMLDialogElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const previousOverflow = useRef("");
  const captionId = useId();
  const english = language === "en";
  const labels = english
    ? { previous: "Previous screenshot", next: "Next screenshot", expand: "Enlarge screenshots", close: "Close gallery", gallery: "Screenshots", hint: "Swipe or use the arrow keys to browse. Enlarge to see details." }
    : { previous: "Imagem anterior", next: "Próxima imagem", expand: "Ampliar imagens", close: "Fechar galeria", gallery: "Capturas de tela", hint: "Deslize ou use as setas do teclado para navegar. Amplie para ver os detalhes." };
  const current = images[index] || images[0];
  if (!current) return null;

  function move(amount: number) { setIndex((index + amount + images.length) % images.length); }
  function onKeyDown(event: KeyboardEvent) {
    if (event.target instanceof HTMLVideoElement) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }
  }
  function startTouch(event: TouchEvent) {
    touchStart.current = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
  }
  function endTouch(event: TouchEvent) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || !event.changedTouches.length) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) move(dx < 0 ? 1 : -1);
  }
  function close() { dialog.current?.close(); }
  // O Safari não foca botões clicados; sem foco, as setas do teclado não chegariam à galeria.
  function step(event: MouseEvent<HTMLButtonElement>, amount: number) { event.currentTarget.focus(); move(amount); }
  const controls = <>
    <button type="button" onClick={event => step(event, -1)} aria-label={labels.previous} disabled={images.length < 2}><ChevronLeft size={20} /></button>
    <span className="software-gallery-counter">{index + 1} / {images.length}</span>
    <button type="button" onClick={event => step(event, 1)} aria-label={labels.next} disabled={images.length < 2}><ChevronRight size={20} /></button>
  </>;

  return (
    <div className="software-gallery" role="region" aria-label={`${projectName}: ${labels.gallery}`} onKeyDown={onKeyDown}>
      <figure className="software-gallery-frame">
        <div className="software-gallery-stage" onTouchStart={startTouch} onTouchEnd={endTouch} onTouchCancel={() => { touchStart.current = null; }}>
          {media || <GalleryCapture key={current.src} screenshot={current} language={language} priority={priority && index === 0} transitionName={transitionName} />}
          {!media && <button ref={expandButton} type="button" className="software-gallery-expand" aria-label={`${labels.expand}: ${projectName}`} onClick={() => {
            previousOverflow.current = document.body.style.overflow;
            dialog.current?.showModal();
            document.body.style.overflow = "hidden";
            // Consciência de origem: a janela cresce a partir do botão que a abriu.
            const from = expandButton.current?.getBoundingClientRect();
            // offsetLeft/offsetTop: posição de layout, sem a escala da animação de abertura.
            const box = dialog.current;
            if (from && box) box.style.setProperty("--rd-origin", `${from.left + from.width / 2 - box.offsetLeft}px ${from.top + from.height / 2 - box.offsetTop}px`);
          }}><Maximize2 size={20} /></button>}
        </div>
        <figcaption id={captionId} className="software-gallery-caption" aria-live="polite"><span>{media ? mediaCaption : current.title[language]}</span><div className="software-gallery-controls">{controls}</div></figcaption>
      </figure>
      {thumbnails && <div className="software-gallery-thumbnails" aria-label={labels.gallery}>
        {images.map((screenshot, slideIndex) => <button key={screenshot.src} type="button" aria-label={`${slideIndex + 1}: ${screenshot.title[language]}`} aria-pressed={slideIndex === index} onClick={() => setIndex(slideIndex)}>
          <Image src={screenshot.src} unoptimized={screenshot.src.startsWith('https:')||screenshot.src.startsWith('/api/media/')} alt="" width={120} height={80} sizes="96px" loading="lazy" />
          <span>{slideIndex === index ? "✓ " : ""}{slideIndex + 1}</span>
        </button>)}
      </div>}
      {showHint && <p className="software-gallery-hint">{labels.hint}</p>}
      <dialog ref={dialog} className="software-gallery-dialog" aria-label={`${projectName}: ${labels.gallery}`} onKeyDown={event => {
        if (event.key !== "Tab") return;
        const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }} onClick={event => { if (event.target === event.currentTarget) close(); }} onClose={() => {
        document.body.style.overflow = previousOverflow.current;
        expandButton.current?.focus();
      }}>
        <div className="software-gallery-modal">
          <button type="button" className="software-gallery-close" onClick={close} aria-label={labels.close} autoFocus><X size={22} /></button>
          <div className="software-gallery-full" onTouchStart={startTouch} onTouchEnd={endTouch} onTouchCancel={() => { touchStart.current = null; }}>
            <GalleryCapture key={current.src} screenshot={current} language={language} enlarged />
          </div>
          <div className="software-gallery-caption"><span aria-live="polite">{current.title[language]}</span><div className="software-gallery-controls">{controls}</div></div>
        </div>
      </dialog>
    </div>
  );
}

function GalleryCapture({ screenshot, language, priority = false, transitionName, enlarged = false }: { screenshot: SoftwareScreenshot; language: "pt-BR" | "en"; priority?: boolean; transitionName?: string; enlarged?: boolean }) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const english = language === "en";
  return <div className={`gallery-capture ${enlarged ? "is-enlarged" : ""}`} aria-busy={status === "loading"}>
    <Image key={attempt} src={attempt ? `${screenshot.src}${screenshot.src.includes('?')?'&':'?'}retry=${attempt}` : screenshot.src} unoptimized={attempt > 0||screenshot.src.startsWith('https:')||screenshot.src.startsWith('/api/media/')} alt={screenshot.alt[language]} width={screenshot.width} height={screenshot.height} priority={priority} loading={priority ? undefined : "lazy"} sizes={enlarged ? "96vw" : "(max-width: 1024px) 100vw, 1100px"} style={{ viewTransitionName: transitionName }} draggable={false} onLoad={() => setStatus("ready")} onError={() => setStatus("error")} />
    {status === "loading" && <span className="gallery-capture-loading" role="status">{english ? "Loading screenshot…" : "Carregando captura…"}</span>}
    {status === "error" && <div className="gallery-capture-error" role="alert"><p>{english ? "The screenshot could not be loaded." : "Não foi possível carregar a captura."}</p><button type="button" onClick={() => { setStatus("loading"); setAttempt(value => value + 1); }}>{english ? "Try again" : "Tentar novamente"}</button></div>}
  </div>;
}
