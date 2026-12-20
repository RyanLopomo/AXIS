"use client";

import React from "react";
import "./redesign.css";
import "./motion.css";
import "./editorial.css";
import "./intro-float.css";
import { Footer } from "./components/layout/Footer";
import { Hero } from "./sections/Hero";
import { About } from "./sections/About";
import { Testimonials } from "./sections/Testimonials";
import { Services } from "./sections/Services";
import { Portfolio } from "./sections/Portfolio";
import { Contact } from "./sections/Contact";
import { Closing } from "./sections/Closing";
import { navigationItems } from "./data/navigation";
import { DynamicNavigation } from "./lightswind/dynamic-navigation";
import { SitePreferencesProvider } from "./context/site-preferences";
import { ManagedNotices } from "./context/public-site";
import { MagneticCursor } from "./lightswind/magnetic-cursor";
import { GlowThread } from "./components/redesign/GlowThread";
import { InteractionEffects } from "./components/redesign/InteractionEffects";
import { IntroExpand } from "./components/redesign/IntroExpand";
import { ScrollFloat } from "./components/redesign/ScrollFloat";

// Traçado do neon da segunda parte (Serviços, Feedbacks e Contato).
const LOWER_THREAD = "M 560 0 C 560 200, 380 260, 400 460 S 650 700, 630 900 S 380 1140, 400 1340 S 640 1580, 610 1780 S 500 1940, 500 2000";

export default function App() {
  return (
    <SitePreferencesProvider>
      <main className="ed-home custom-cursor min-h-screen overflow-x-clip bg-[var(--axis-bg)] font-sans text-white selection:bg-cyan-400 selection:text-[#020916]">
        <MagneticCursor />
        <InteractionEffects />
        <ScrollFloat />

        <div className="relative z-10">
          <DynamicNavigation items={navigationItems} logo="/logo-axis-mark.webp" />
          <ManagedNotices area="banner" />
          {/* Abertura AXIS: ao rolar, a moldura cresce e revela o Hero. */}
          <IntroExpand>
            <Hero />
          </IntroExpand>
          <About />
          <Portfolio />
          <div className="rd-story">
            <GlowThread path={LOWER_THREAD} />
            <Services />
            <Testimonials />
            <Contact />
          </div>
          {/* Fim da página: estica e volta como elástico ao forçar a rolagem. */}
          <div className="rd-elastic">
            <Closing />
            <Footer />
          </div>
        </div>
      </main>
    </SitePreferencesProvider>
  );
}
