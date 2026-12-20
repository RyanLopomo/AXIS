const imageVariants:Record<string,string>={
  '/portfolio/crison-capture.png':'/portfolio/crison-card.webp',
  '/portfolio/pizzafire.jpg':'/portfolio/pizzafire-card.webp',
  '/Dark/01_dark.png':'/portfolio/clipes-card.webp',
};
export function publicImageSource(source:string){return imageVariants[source]||source;}
