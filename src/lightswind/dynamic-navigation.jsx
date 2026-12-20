"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Languages, Menu, Moon, Sun, X } from "lucide-react";
import { useSitePreferences } from "../context/site-preferences";
import { useLiquidGlass } from "../components/useLiquidGlass";

const labels = {
  "pt-BR": {
    Inicio: "Início",
    Sobre: "Sobre",
    Portfolio: "Portfólio",
    Servicos: "Serviços",
    Contato: "Contato",
  },
  en: {
    Inicio: "Home",
    Sobre: "About",
    Portfolio: "Portfolio",
    Servicos: "Services",
    Contato: "Contact",
  },
};

const labelKeys = {
  "#inicio": "Inicio",
  "#sobre": "Sobre",
  "#portfolio": "Portfolio",
  "#servicos": "Servicos",
  "#contato": "Contato",
};

export function DynamicNavigation({ items, logo, homePath = "", brandHref, trackSections = false, offsetTarget }) {
  // "closing" mantém o menu montado durante a animação de fechar.
  const [menuState, setMenuState] = useState("closed");
  const isOpen = menuState === "open";
  const isClosing = menuState === "closing";
  const closeTimerRef = useRef(0);
  function setIsOpen(next) {
    const value = typeof next === "function" ? next(isOpen) : next;
    window.clearTimeout(closeTimerRef.current);
    if (value) {
      setMenuState("open");
      return;
    }
    // Sem animação de saída, o menu sai na hora.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setMenuState("closed");
      return;
    }
    setMenuState((current) => (current === "open" ? "closing" : current));
    closeTimerRef.current = window.setTimeout(() => setMenuState((current) => (current === "closing" ? "closed" : current)), 200);
  }
  const [activeHref, setActiveHref] = useState(trackSections ? items[0]?.href : null);
  const headerRef = useRef(null);
  const menuButtonRef = useRef(null);
  const navigationFrameRef = useRef(0);
  const mobileMenuId = useId();
  const barRef = useRef(null);
  const panelRef = useRef(null);
  const { language, setLanguage, isDark, toggleTheme } = useSitePreferences();
  useLiquidGlass(barRef);
  useLiquidGlass(panelRef, isOpen || isClosing);

  const translatedItems = useMemo(
    () =>
      items.map((item) => {
        const key = labelKeys[item.href];
        return {
          ...item,
          href: `${homePath}${item.href}`,
          label: key ? labels[language][key] : (typeof item.label === "string" ? item.label : item.label[language] || item.label["pt-BR"]),
        };
      }),
    [items, language, homePath],
  );

  useEffect(() => {
    const header = headerRef.current;
    if (!header || (!trackSections && !offsetTarget)) return;
    let frame = 0;
    const scope = offsetTarget ? header.closest(offsetTarget) : null;
    function measure() {
      // offsetHeight uses layout pixels, including CSS zoom without double-scaling.
      scope?.style.setProperty("--axis-navigation-height", `${header.offsetHeight}px`);
    }
    function updateSection() {
      frame = 0;
      if (!trackSections) return;
      const threshold = header.getBoundingClientRect().bottom + 32;
      let current = translatedItems[0]?.href;
      for (const item of translatedItems) {
        const section = item.href.startsWith("#") ? document.getElementById(item.href.slice(1)) : null;
        if (section && section.getBoundingClientRect().top <= threshold) current = item.href;
      }
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) current = translatedItems.at(-1)?.href || current;
      setActiveHref(current);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(updateSection);
    }
    const observer = new ResizeObserver(() => { measure(); schedule(); });
    observer.observe(header, { box: "border-box" });
    measure();
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      scope?.style.removeProperty("--axis-navigation-height");
    };
  }, [trackSections, offsetTarget, translatedItems]);

  useEffect(() => () => cancelAnimationFrame(navigationFrameRef.current), []);

  useEffect(() => () => window.clearTimeout(closeTimerRef.current), []);

  function navigateToSection(event, href) {
    if (!trackSections || !href.startsWith("#") || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) { setIsOpen(false); return; }
    const section = document.getElementById(href.slice(1));
    if (!section) return;
    event.preventDefault();
    setIsOpen(false);
    cancelAnimationFrame(navigationFrameRef.current);
    navigationFrameRef.current = requestAnimationFrame(() => {
      const header = headerRef.current;
      if (!header) return;
      const scope = offsetTarget ? header.closest(offsetTarget) : null;
      scope?.style.setProperty("--axis-navigation-height", `${header.offsetHeight}px`);
      // Measure after closing the mobile panel so it cannot inflate the anchor offset.
      const top = section.getBoundingClientRect().top + window.scrollY - header.getBoundingClientRect().bottom - 24;
      if (window.location.hash !== href) window.history.pushState(window.history.state, "", href);
      window.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      section.focus({ preventScroll: true });
      setActiveHref(href);
    });
  }

  function selectLanguage(nextLanguage) {
    setLanguage(nextLanguage);
    setIsOpen(false);
  }

  return (
    <>
    {(isOpen || isClosing) && (
      <div className={`rd-backdrop md:hidden ${isClosing ? "is-closing" : ""}`} aria-hidden="true" onClick={() => setIsOpen(false)} />
    )}
    <header ref={headerRef} className="fixed left-0 top-0 z-50 w-full px-4 pt-4 sm:px-6" onKeyDown={event => {
      if (trackSections && isOpen && event.key === "Escape") { event.preventDefault(); setIsOpen(false); menuButtonRef.current?.focus(); }
    }}>
      <div className="mx-auto max-w-7xl">
        <div ref={barRef} className="axis-nav-glass flex min-h-16 items-center justify-between rounded-full border px-4 py-2 shadow-2xl backdrop-blur-2xl sm:px-5">
          <a href={brandHref || `${homePath}#inicio`} className="flex min-h-11 items-center gap-3" aria-label="AXIS Home">
            <Image src={logo} alt="AXIS" width={36} height={45} className="h-9 w-9 object-contain" />
            <span className="text-sm font-semibold uppercase tracking-[0.22em]">AXIS</span>
          </a>

          <nav className="axis-navigation-desktop hidden items-center gap-1 md:flex" aria-label="Navegação principal">
            {translatedItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                aria-current={trackSections && activeHref === item.href ? "location" : undefined}
                onClick={event => navigateToSection(event, item.href)}
                className="inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-medium transition hover:bg-cyan-300/10 hover:text-cyan-300"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="axis-navigation-desktop hidden items-center gap-2 md:flex">
            <div className="flex items-center rounded-full border border-white/10 bg-white/[0.04] p-0.5">
              <Languages size={15} className="mx-2 text-cyan-300" aria-hidden="true" />
              {["pt-BR", "en"].map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => selectLanguage(option)}
                  className={`min-h-11 min-w-11 rounded-full px-3 py-1.5 text-xs font-bold uppercase transition ${
                    language === option ? "bg-cyan-300 text-[#02101c]" : "text-current/70 hover:text-current"
                  }`}
                  aria-pressed={language === option}
                >
                  {option === "pt-BR" ? "PT" : "EN"}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] transition hover:border-cyan-300/45 hover:text-cyan-300"
              aria-label={isDark ? "Ativar modo claro" : "Ativar modo escuro"}
              aria-pressed={!isDark}
            >
              <span key={isDark ? "sun" : "moon"} className="rd-icon-swap">{isDark ? <Sun size={17} /> : <Moon size={17} />}</span>
            </button>
          </div>

          <button
            ref={menuButtonRef}
            type="button"
            onClick={(event) => {
              // O Safari não foca botões clicados; sem foco, o Esc não fecharia o menu.
              event.currentTarget.focus();
              setIsOpen((current) => !current);
            }}
            className="axis-navigation-mobile-toggle inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] md:hidden"
            aria-label={isOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={isOpen}
            aria-controls={trackSections ? mobileMenuId : undefined}
          >
            <span key={isOpen ? "close" : "open"} className="rd-icon-swap">{isOpen ? <X size={18} /> : <Menu size={18} />}</span>
          </button>
        </div>

        {(isOpen || isClosing) && (
          <div ref={panelRef} id={mobileMenuId} className={`axis-navigation-mobile-panel axis-nav-glass rd-menu-born ${isClosing ? "is-closing" : ""} relative z-50 mt-3 rounded-3xl border p-3 shadow-2xl backdrop-blur-2xl md:hidden`}>
            <nav className="grid gap-1" aria-label="Navegação mobile">
              {translatedItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={event => navigateToSection(event, item.href)}
                  aria-current={trackSections && activeHref === item.href ? "location" : undefined}
                  className="rounded-2xl px-4 py-3 text-sm font-semibold transition hover:bg-cyan-300/10 hover:text-cyan-300"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
              <div className="flex rounded-full border border-white/10 bg-white/[0.04] p-1">
                {["pt-BR", "en"].map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => selectLanguage(option)}
                    className={`min-h-11 min-w-11 rounded-full px-4 py-2 text-xs font-bold uppercase transition ${
                      language === option ? "bg-cyan-300 text-[#02101c]" : "text-current/70"
                    }`}
                    aria-pressed={language === option}
                  >
                    {option === "pt-BR" ? "PT" : "EN"}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.04]"
                aria-label={isDark ? "Ativar modo claro" : "Ativar modo escuro"}
                aria-pressed={!isDark}
              >
                <span key={isDark ? "sun" : "moon"} className="rd-icon-swap">{isDark ? <Sun size={18} /> : <Moon size={18} />}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
    </>
  );
}
