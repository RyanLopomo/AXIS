"use client";

import Image from "next/image";
import { useManagedProduct, useManagedScreenshots } from "../../context/public-site";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { Film, ImageIcon, Maximize2, Pause, Play, RotateCcw } from "lucide-react";
import { astockDemoVideo, astockOffice } from "../../data/astockMedia";
import { softwareScreenshots } from "../../data/softwareScreenshots";
import { SoftwareScreenshotGallery } from "../SoftwareScreenshotGallery";

type Props = {
  language: "pt-BR" | "en";
  theme: string;
  selectedIndex: number;
  onIndexChange: (index: number) => void;
};

export function AstockDemoMonitor({ language, theme, selectedIndex, onIndexChange }: Props) {
  const product = useManagedProduct("astock");
  const screenshots = useManagedScreenshots("astock", softwareScreenshots.astock);
  const demoVideo = product?.data.videos[0] ? { src: product.data.videos[0], captions: undefined } : astockDemoVideo;
  const english = language === "en";
  const text = english ? {
    eyebrow: "ORGANIZE. FIND. RECEIVE.", subtitle: "Your stock in order. Your operation in motion.",
    preview: "Preview my video", watch: "Watch the demo", screenshots: "Show screenshots", movement: "Enable movement", pause: "Pause movement",
    videoLabel: "ASTOCK video demonstration", localLabel: "Local video preview", localNote: "Local preview: the file stays in this browser and is not uploaded.",
    noVideo: "Official demonstration video in preparation. Explore the real screenshots or preview your own video.",
    loading: "Loading video…", error: "This video could not be played. Try again or choose a format supported by your browser.",
    retry: "Try again", invalid: "Choose a video file, such as MP4 or WebM.", selected: "Video selected. Use the player controls to start.",
    feature: "Explore features", disclosure: "Real application interface · Demonstration data",
    fullscreen: "Video fullscreen", fullscreenFallback: "Use the player's fullscreen control if available in your browser.",
  } : {
    eyebrow: "ORGANIZE. LOCALIZE. RECEBA.", subtitle: "Seu estoque em ordem. Sua operação em movimento.",
    preview: "Prévia com meu vídeo", watch: "Assistir à demonstração", screenshots: "Ver capturas", movement: "Ativar movimento", pause: "Pausar movimento",
    videoLabel: "Demonstração em vídeo do ASTOCK", localLabel: "Prévia de vídeo local", localNote: "Prévia local: o arquivo permanece neste navegador e não é enviado ao servidor.",
    noVideo: "Vídeo oficial em preparação. Explore as capturas reais ou visualize seu próprio vídeo.",
    loading: "Carregando vídeo…", error: "Não foi possível reproduzir este vídeo. Tente novamente ou escolha um formato compatível com seu navegador.",
    retry: "Tentar novamente", invalid: "Escolha um arquivo de vídeo, como MP4 ou WebM.", selected: "Vídeo selecionado. Use os controles do player para iniciar.",
    feature: "Explorar funcionalidades", disclosure: "Interface real do aplicativo · Dados de demonstração",
    fullscreen: "Vídeo em tela cheia", fullscreenFallback: "Use o controle de tela cheia do player, se disponível no navegador.",
  };
  const [localVideo, setLocalVideo] = useState<string>();
  const [showVideo, setShowVideo] = useState(false);
  const [videoStatus, setVideoStatus] = useState<"loading" | "ready" | "error">("ready");
  const [fileError, setFileError] = useState(false);
  const [movement, setMovement] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [fullscreenUnavailable, setFullscreenUnavailable] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const monitorRef = useRef<HTMLDivElement>(null);
  const previewId = useId();
  const videoSource = localVideo || demoVideo?.src;

  useEffect(() => () => { if (localVideo) URL.revokeObjectURL(localVideo); }, [localVideo]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !showVideo) return;
    const pauseWhenHidden = () => { if (document.hidden) video.pause(); };
    const observer = new IntersectionObserver(entries => { if (!entries[0].isIntersecting) video.pause(); });
    observer.observe(video);
    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", pauseWhenHidden); video.pause(); };
  }, [showVideo, videoSource]);

  function resetPosition() {
    monitorRef.current?.style.setProperty("--monitor-x", "0deg");
    monitorRef.current?.style.setProperty("--monitor-y", "0deg");
  }
  function followPointer(event: PointerEvent<HTMLDivElement>) {
    if (!movement || showVideo || event.pointerType !== "mouse" || document.hidden || !window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    if (event.target instanceof Element && (!event.target.closest(".software-gallery-stage") || event.target.closest("button, a, video, dialog"))) { resetPosition(); return; }
    const bounds = event.currentTarget.getBoundingClientRect();
    const horizontal = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
    const vertical = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));
    monitorRef.current?.style.setProperty("--monitor-x", `${-vertical * 0.7}deg`);
    monitorRef.current?.style.setProperty("--monitor-y", `${horizontal * 1.1}deg`);
  }
  function selectScreenshot(index: number) { setShowVideo(false); setPlaying(false); resetPosition(); onIndexChange(index); }
  const video = showVideo && videoSource ? <div className="astock-video-content">
    <video key={videoSource} ref={videoRef} src={videoSource} poster={screenshots[0].src} controls playsInline preload="metadata" aria-label={localVideo ? text.localLabel : text.videoLabel}
      onLoadedMetadata={() => setVideoStatus("ready")} onCanPlay={() => setVideoStatus("ready")} onWaiting={() => setVideoStatus("loading")} onPlaying={() => { setVideoStatus("ready"); setPlaying(true); resetPosition(); }} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => { setVideoStatus("error"); setPlaying(false); }}>
      {!localVideo && demoVideo?.captions?.map(track => <track key={track.src} kind="captions" src={track.src} srcLang={track.language} label={track.label} default={track.default} />)}
    </video>
    {videoStatus === "loading" && <p className="astock-video-loading" role="status">{text.loading}</p>}
    {videoStatus === "error" && <div className="astock-video-error" role="alert"><p>{text.error}</p><button type="button" onClick={() => { setVideoStatus("loading"); videoRef.current?.load(); }}><RotateCcw size={16} aria-hidden="true" />{text.retry}</button><button type="button" onClick={() => selectScreenshot(selectedIndex)}>{text.screenshots}</button></div>}
  </div> : undefined;

  return <>
    <section id="visao-geral" tabIndex={-1} className="astock-office-hero" aria-labelledby="astock-title">
      <div className="astock-office-background" aria-hidden="true"><Image src={theme === "light" ? astockOffice.day : astockOffice.night} alt="" fill sizes="100vw" priority className="astock-office-photo" /></div>
      <div className="astock-office-heading"><p className="product-eyebrow">{text.eyebrow}</p><h1 id="astock-title">ASTOCK</h1><p>{text.subtitle}</p></div>
      <div ref={monitorRef} className={`astock-monitor ${showVideo ? "is-video" : ""} ${playing ? "is-playing" : ""}`} onPointerMove={followPointer} onPointerLeave={resetPosition}>
        <SoftwareScreenshotGallery images={screenshots} projectName="ASTOCK" language={language} transitionName="astock-cover" priority selectedIndex={selectedIndex} onIndexChange={selectScreenshot} media={video} mediaCaption={localVideo ? text.localLabel : text.videoLabel} thumbnails={false} showHint={false} />
      </div>
    </section>
    <div className="astock-demo-console" role="group" aria-label={english ? "Demonstration controls" : "Controles da demonstração"}>
      <div className="astock-demo-actions">
        <a className="product-primary-action" href="#funcionalidades">{text.feature}<span aria-hidden="true">↓</span></a>
        {demoVideo && <button type="button" onClick={() => { setShowVideo(true); setVideoStatus("loading"); resetPosition(); }}><Play size={17} aria-hidden="true" />{text.watch}</button>}
        <button type="button" onClick={() => inputRef.current?.click()} aria-describedby={previewId}><Film size={17} aria-hidden="true" />{text.preview}</button>
        <input ref={inputRef} type="file" accept="video/*" hidden aria-label={text.preview} onChange={event => {
          const file = event.target.files?.[0]; event.target.value = "";
          if (!file) return;
          if (!file.type.startsWith("video/") && !/\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name)) { setFileError(true); return; }
          const url = URL.createObjectURL(file);
          setFileError(false); setLocalVideo(url); setShowVideo(true); setVideoStatus("loading"); resetPosition();
        }} />
        {showVideo && <button type="button" onClick={() => selectScreenshot(selectedIndex)}><ImageIcon size={17} aria-hidden="true" />{text.screenshots}</button>}
        {showVideo && <button type="button" onClick={async () => {
          const element = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
          try {
            if (element?.requestFullscreen) await element.requestFullscreen();
            else if (element?.webkitEnterFullscreen) element.webkitEnterFullscreen();
            else setFullscreenUnavailable(true);
          } catch { setFullscreenUnavailable(true); }
        }}><Maximize2 size={17} aria-hidden="true" />{text.fullscreen}</button>}
        <button type="button" className="astock-motion-control" aria-pressed={movement} disabled={showVideo} onClick={() => { setMovement(value => !value); resetPosition(); }}>{movement ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}{movement ? text.pause : text.movement}</button>
      </div>
      <div className="astock-demo-notes"><p id={previewId}>{localVideo ? text.localNote : text.noVideo}</p><p className="product-eyebrow">{text.disclosure}</p></div>
      {fileError && <p role="alert">{text.invalid}</p>}
      {showVideo && videoStatus === "ready" && !playing && <p role="status">{text.selected}</p>}
      {showVideo && fullscreenUnavailable && <p role="status">{text.fullscreenFallback}</p>}
    </div>
  </>;
}
