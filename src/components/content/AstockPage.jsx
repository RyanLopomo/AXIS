"use client";

import { useProductCopy, useManagedScreenshots, ManagedProductAction } from "../../context/public-site";

import Image from "next/image";
import { useState } from "react";
import { Barcode, Boxes, Check, ClipboardCheck, Download, FileCode2, History, PackageCheck } from "lucide-react";
import { useSitePreferences } from "../../context/site-preferences";
import { softwareScreenshots } from "../../data/softwareScreenshots";
import { astockRelease, officialDownloadUrl } from "../../data/softwareReleases";
import { institutionalData } from "../../config/institutionalData";
import { SoftwareScreenshotGallery } from "../SoftwareScreenshotGallery";
import { InstitutionalContactDetails } from "./InstitutionalContactDetails";
import { AstockDemoMonitor } from "./AstockDemoMonitor";

const icons = [Boxes, PackageCheck, FileCode2, Barcode, ClipboardCheck, History];

export function AstockPage() {
  const { language, theme } = useSitePreferences();
  const [selectedScreenshot, setSelectedScreenshot] = useState(0);
  const [selectedFeature, setSelectedFeature] = useState(0);
  const screenshots = useManagedScreenshots("astock", softwareScreenshots.astock);
  const managedCopy = useProductCopy("astock");
  const text = managedCopy[language] || managedCopy["pt-BR"];
  const downloadUrl = officialDownloadUrl(astockRelease);
  const release = astockRelease;
  return (
    <div className="astock-page">
      <AstockDemoMonitor language={language} theme={theme} selectedIndex={selectedScreenshot} onIndexChange={setSelectedScreenshot} />
      <div className="astock-content">
      <ManagedProductAction slug="astock" />
      <section className="astock-introduction"><p className="product-eyebrow">ASTOCK / AXIS</p><h2>{text.subtitle}</h2><p>{text.intro}</p></section>

      <section id="funcionalidades" tabIndex={-1} className="scroll-mt-8 py-12 sm:py-16" aria-labelledby="astock-features">
        <h2 id="astock-features" className="text-2xl font-bold tracking-tight sm:text-3xl">{text.features}</h2>
        <div className="astock-feature-story">
          <div id="astock-feature-capture" className="astock-feature-visual">
            <SoftwareScreenshotGallery images={screenshots.length > 1 ? screenshots.slice(1) : screenshots} projectName={language === "en" ? "ASTOCK — features" : "ASTOCK — funcionalidades"} language={language} selectedIndex={selectedFeature} onIndexChange={setSelectedFeature} />
            <div className="astock-feature-selected" aria-live="polite"><h3>{text.featureItems[selectedFeature][0]}</h3><p>{text.featureItems[selectedFeature][1]}</p></div>
            <p className="astock-screen-note">{text.screenshots}</p>
          </div>
          <div className="astock-feature-options" role="group" aria-label={text.features}>
            {text.featureItems.map(([title], index) => { const Icon = icons[index]; return <button type="button" key={title} aria-pressed={selectedFeature === index} aria-controls="astock-feature-capture" onClick={() => setSelectedFeature(index)}><span className="astock-feature-number">0{index + 1}</span><Icon size={20} aria-hidden="true" /><span>{title}</span>{selectedFeature === index && <Check size={20} aria-hidden="true" />}</button>; })}
          </div>
        </div>
      </section>

      <section id="como-funciona" tabIndex={-1} className="py-12 sm:py-16" aria-labelledby="astock-how">
        <h2 id="astock-how" className="text-2xl font-bold tracking-tight sm:text-3xl">{text.how}</h2>
        <ol className="mt-8 grid gap-4 lg:grid-cols-3">{text.steps.map(([title, description], index) => { const screenshot = screenshots[[1, 2, 5][index]] || screenshots[0]; return <li key={title} className="software-panel overflow-hidden rounded-2xl border"><Image src={screenshot.src} unoptimized={screenshot.src.startsWith("https:") || screenshot.src.startsWith("/api/media/")} alt={screenshot.alt[language]} width={screenshot.width} height={screenshot.height} sizes="(max-width: 1024px) 100vw, 33vw" loading="lazy" className="h-auto w-full" /><div className="p-6"><span className="software-accent text-sm font-bold tracking-widest">0{index + 1}</span><h3 className="mt-5 text-lg font-semibold">{title}</h3><p className="mt-3 text-sm leading-6 text-[var(--axis-muted)]">{description}</p></div></li>; })}</ol>
      </section>

      <section className="py-12 sm:py-16" aria-labelledby="astock-benefits">
        <h2 id="astock-benefits" className="text-2xl font-bold tracking-tight sm:text-3xl">{text.benefits}</h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">{text.benefitItems.map(([title, description]) => <article key={title} className="astock-benefit pl-5"><h3 className="text-lg font-semibold">{title}</h3><p className="mt-3 text-sm leading-6 text-[var(--axis-muted)]">{description}</p></article>)}</div>
      </section>

      <section id="download" tabIndex={-1} className="software-panel mt-12 scroll-mt-8 rounded-3xl border p-6 sm:p-10" aria-labelledby="astock-download">
        <Download size={26} className="software-accent" />
        <h2 id="astock-download" className="mt-4 text-2xl font-bold sm:text-3xl">{text.download}</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--axis-muted)]">{downloadUrl ? text.releaseIntro : text.downloadIntro}</p>
        <dl className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{[[text.version, release.version], [text.platform, release.platform], [text.size, release.fileSize], [text.date, release.releaseDate]].map(([label, value]) => <div key={label}><dt className="text-xs text-[var(--axis-muted)]">{label}</dt><dd className="mt-2 text-sm font-semibold">{value || text.pending}</dd></div>)}</dl>
        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          <div><h3 className="font-semibold">{text.requirements}</h3>{release.requirements?.length ? <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[var(--axis-muted)]">{release.requirements.map(item => <li key={item[language]}>{item[language]}</li>)}</ul> : <p className="mt-3 text-sm leading-6 text-[var(--axis-muted)]">{text.requirementsPending}</p>}</div>
          <div><h3 className="font-semibold">{text.installation}</h3>{release.installation?.length ? <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[var(--axis-muted)]">{release.installation.map(item => <li key={item[language]}>{item[language]}</li>)}</ol> : <p className="mt-3 text-sm leading-6 text-[var(--axis-muted)]">{text.installationPending}</p>}</div>
        </div>
        {release.sha256 && <div className="mt-6"><h3 className="text-sm font-semibold">{text.integrity}</h3><code className="mt-2 block break-all text-xs text-[var(--axis-muted)]">{release.sha256}</code></div>}
        {release.history?.length > 0 && <div className="mt-6"><h3 className="font-semibold">{text.history}</h3><ul className="mt-3 space-y-2 text-sm">{release.history.map(item => <li key={item.version}><strong>{item.version}</strong> — {item.notes[language]}</li>)}</ul></div>}
        {downloadUrl ? <a href={downloadUrl} className="product-primary-action mt-8"><Download size={18} />{text.downloadAction}</a> : <button type="button" disabled className="mt-8 inline-flex min-h-12 cursor-not-allowed items-center gap-2 rounded-lg border border-[var(--axis-nav-border)] px-6 text-sm font-semibold text-[var(--axis-muted)]"><Download size={18} aria-hidden="true" />{text.preparing}</button>}
      </section>

      <section className="mt-10" aria-label={text.siteLinks}>
        <p className="max-w-3xl text-sm leading-6 text-[var(--axis-muted)]">{text.legal}</p>
        <div className="software-accent mt-3 flex flex-wrap gap-5 text-sm"><a className="inline-flex min-h-11 items-center underline underline-offset-4" href={institutionalData.legalPaths.terms}>{text.terms}</a><a className="inline-flex min-h-11 items-center underline underline-offset-4" href={institutionalData.legalPaths.privacy}>{text.privacy}</a></div>
        <div className="mt-4"><InstitutionalContactDetails language={language} /></div>
      </section>
      </div>
    </div>
  );
}
