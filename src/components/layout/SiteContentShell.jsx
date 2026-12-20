"use client";

import Link from "next/link";
import { ManagedNotices } from "../../context/public-site";
import { MagneticCursor } from "../../lightswind/magnetic-cursor";
import { ArrowLeft, Moon, Sun } from "lucide-react";
import { SitePreferencesProvider, useSitePreferences } from "../../context/site-preferences";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { astockNavigationItems } from "../../data/navigation";

export function SiteContentShell({ children, variant = "institutional" }) {
  return (
    <SitePreferencesProvider>
      <ContentFrame variant={variant}>{children}</ContentFrame>
    </SitePreferencesProvider>
  );
}

function ContentFrame({ children, variant }) {
  const { language, setLanguage, theme, toggleTheme } = useSitePreferences();
  const isEnglish = language === "en";
  const isProduct = variant === "product";

  const content = (
    <main className={`${variant === "product" ? "axis-product-shell" : "axis-atmosphere overflow-x-hidden"} min-h-screen bg-[var(--axis-bg)] text-[var(--axis-fg)]`}>
      {variant !== "product" && <MagneticCursor />}
      {!isProduct && <header className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-5 sm:px-8">
        <Link prefetch={false} href="/" className="inline-flex min-h-11 items-center gap-2 rounded-full text-sm font-semibold tracking-[0.16em] text-[var(--axis-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">
          <ArrowLeft size={17} aria-hidden="true" /> AXIS
        </Link>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setLanguage(isEnglish ? "pt-BR" : "en")} className="min-h-11 rounded-full border border-white/15 px-3 text-xs font-semibold text-[var(--axis-fg)] hover:border-cyan-300/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300" aria-label={isEnglish ? "Mudar idioma para português" : "Switch language to English"}>
            {isEnglish ? "EN" : "PT"}
          </button>
          <button type="button" onClick={toggleTheme} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 text-[var(--axis-fg)] hover:border-cyan-300/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300" aria-label={isEnglish ? "Toggle color theme" : "Alternar tema de cores"}>
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </header>}
      <ManagedNotices area="banner" />
      {children}
      <div className="mx-auto max-w-7xl px-5 sm:px-8"><Footer /></div>
    </main>
  );

  return isProduct ? <div className="astock-route"><Navbar items={astockNavigationItems} brandHref="/" trackSections offsetTarget=".astock-route" />{content}</div> : content;
}
